const Booking = require('../models/Booking');
const Equipment = require('../models/Equipment');
const DamageReport = require('../models/DamageReport');
const HandoverRecord = require('../models/HandoverRecord');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { recordAudit } = require('../services/auditService');
const {
  withOptionalTransaction,
  assertValidTransition,
  calculateReturnSettlement,
  buildReceiptMetadata,
  expireOverdueUnpickedBookings,
} = require('../services/bookingService');
const {
  buildHandoverQrState,
  decryptToken,
  buildQrPayload,
  hashToken,
  tokensEqual,
  parseQrCredentials,
} = require('../services/handoverQrService');
const { finalizeUploadedImages, safeDeleteFiles } = require('../services/uploadService');

function canViewBookingHandover(user, booking) {
  if (user.role === 'admin') return true;
  const userId = user._id.toString();
  return (
    booking.customerId.toString() === userId ||
    booking.operatorId.toString() === userId
  );
}

function canManageBookingHandover(user, booking) {
  if (user.role === 'admin') return true;
  const ownerId = booking.operatorId?._id ? booking.operatorId._id : booking.operatorId;
  return ownerId.toString() === user._id.toString();
}

function parseJsonArrayInput(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string' && value.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  }
  return [];
}

function sanitizeChecklist(checklist) {
  const arr = parseJsonArrayInput(checklist);
  return arr
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean)
    .slice(0, 20);
}

function sanitizeAccessoriesChecklist(accessoriesChecklist, bookingAccessories = []) {
  const arr = parseJsonArrayInput(accessoriesChecklist);
  if (arr.length === 0) {
    return (bookingAccessories || []).map((acc) => ({
      accessoryId: acc.accessoryId,
      name: acc.name,
      verified: true,
    }));
  }

  return arr
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      accessoryId: item.accessoryId || undefined,
      name: typeof item.name === 'string' ? item.name.trim() : '',
      verified: Boolean(item.verified),
    }))
    .filter((item) => item.name)
    .slice(0, 20);
}

function getEffectiveQrStatus(qrNode, now = new Date()) {
  if (!qrNode || !qrNode.status) return 'none';
  if (qrNode.status === 'active' && qrNode.expiresAt && new Date(qrNode.expiresAt) <= now) {
    return 'expired';
  }
  return qrNode.status;
}

/**
 * Helper: Resolve which QR slot ('pickup' or 'return') a scanned payload targets.
 */
function resolveQrPurposeForBooking(booking, parsed, incomingHash) {
  if (parsed.purpose === 'return') {
    return 'return';
  }
  if (parsed.purpose === 'pickup') {
    return 'pickup';
  }

  // Backward support for legacy v1 QR payloads without explicit purpose field
  const returnHash = booking.returnQr ? booking.returnQr.tokenHash : null;
  if (returnHash && tokensEqual(incomingHash, returnHash)) {
    return 'return';
  }
  return 'pickup';
}

/**
 * POST /api/handover
 * Manual pickup fallback (moves booking approved -> active and generates return QR).
 */
const recordPickup = asyncHandler(async (req, res) => {
  let uploadedUrls = [];
  try {
    const { bookingId, pickupCondition, pickupNotes = '' } = req.body;
    uploadedUrls = await finalizeUploadedImages(req.files, 'handovers');

    const result = await withOptionalTransaction(async (session) => {
      const booking = await Booking.findById(bookingId).session(session || null);
      if (!booking) {
        throw new ApiError(404, 'Booking not found.');
      }
      if (!canManageBookingHandover(req.user, booking)) {
        throw new ApiError(403, 'You are not authorized to record pickup for this booking.');
      }

      assertValidTransition(booking.status, 'active');

      const existingHandover = await HandoverRecord.findOne({ bookingId: booking._id }).session(
        session || null
      );
      if (existingHandover) {
        throw new ApiError(409, 'Pickup handover has already been recorded for this booking.');
      }

      const now = new Date();
      const { handoverQrDoc: returnQrDoc } = buildHandoverQrState(booking, 'return');

      const setFields = {
        status: 'active',
        rentedAt: now,
        returnQr: returnQrDoc,
      };
      if (booking.handoverQr && booking.handoverQr.status === 'active') {
        setFields['handoverQr.status'] = 'consumed';
        setFields['handoverQr.consumedAt'] = now;
        setFields['handoverQr.consumedBy'] = req.user._id;
        setFields['handoverQr.encryptedToken'] = null;
      }

      const updatedBooking = await Booking.findOneAndUpdate(
        { _id: booking._id, status: 'approved' },
        { $set: setFields },
        { new: true, session: session || undefined }
      );
      if (!updatedBooking) {
        throw new ApiError(409, 'Booking status changed concurrently before handover.');
      }

      const createdList = await HandoverRecord.create(
        [
          {
            bookingId: booking._id,
            operatorId: req.user._id,
            verifiedByAdminId: req.user._id,
            handoverMethod: 'manual',
            pickupCondition: pickupCondition.trim(),
            pickupNotes: pickupNotes ? pickupNotes.trim() : '',
            pickupImages: uploadedUrls,
            pickupDate: now,
          },
        ],
        session ? { session } : {}
      );
      const handover = createdList[0];

      await recordAudit({
        userId: req.user._id,
        action: 'EQUIPMENT_PICKUP',
        entityType: 'HandoverRecord',
        entityId: handover._id,
        description: `Equipment pickup recorded for booking ${booking._id}.`,
        session,
      });

      return { handover, booking: updatedBooking };
    });

    return sendSuccess(res, 201, 'Equipment pickup handover recorded.', result);
  } catch (err) {
    await safeDeleteFiles(req.files);
    await safeDeleteFiles(uploadedUrls);
    throw err;
  }
});

/**
 * GET /api/handover/qr/:bookingId
 * Return QR pass status. ONLY the booking's Customer owner receives the secret qrPayload!
 * Admins and operators only see safe status/timestamps (never the customer's QR secret).
 */
const getHandoverQr = asyncHandler(async (req, res) => {
  await expireOverdueUnpickedBookings();

  let booking = await Booking.findById(req.params.bookingId)
    .select('+handoverQr.encryptedToken +returnQr.encryptedToken')
    .populate('handoverQr.consumedBy', 'name email role')
    .populate('returnQr.consumedBy', 'name email role');

  if (!booking) {
    throw new ApiError(404, 'Booking not found.');
  }
  if (!canViewBookingHandover(req.user, booking)) {
    throw new ApiError(403, 'You are not authorized to access the handover QR for this booking.');
  }

  const now = new Date();
  const isCustomerOwner = booking.customerId.toString() === req.user._id.toString();

  // Auto-issue Pickup QR if approved and missing
  const hasNoPickupQr = !booking.handoverQr || booking.handoverQr.status === 'none';
  if (booking.status === 'approved' && hasNoPickupQr) {
    const { handoverQrDoc } = buildHandoverQrState(booking, 'pickup');
    const updated = await Booking.findOneAndUpdate(
      { _id: booking._id, status: 'approved', 'handoverQr.status': { $in: ['none', null] } },
      { $set: { handoverQr: handoverQrDoc } },
      { new: true }
    )
      .select('+handoverQr.encryptedToken +returnQr.encryptedToken')
      .populate('handoverQr.consumedBy', 'name email role')
      .populate('returnQr.consumedBy', 'name email role');
    if (updated) {
      booking = updated;
    }
  }

  // Auto-issue Return QR if rented/active and missing
  const isCurrentlyRented = booking.status === 'rented' || booking.status === 'active';
  const hasNoReturnQr = !booking.returnQr || booking.returnQr.status === 'none';
  if (isCurrentlyRented && hasNoReturnQr) {
    const { handoverQrDoc: returnQrDoc } = buildHandoverQrState(booking, 'return');
    const updated = await Booking.findOneAndUpdate(
      { _id: booking._id, status: { $in: ['rented', 'active'] }, 'returnQr.status': { $in: ['none', null] } },
      { $set: { returnQr: returnQrDoc } },
      { new: true }
    )
      .select('+handoverQr.encryptedToken +returnQr.encryptedToken')
      .populate('handoverQr.consumedBy', 'name email role')
      .populate('returnQr.consumedBy', 'name email role');
    if (updated) {
      booking = updated;
    }
  }

  const pickupStatus = getEffectiveQrStatus(booking.handoverQr, now);
  const returnStatus = getEffectiveQrStatus(booking.returnQr, now);

  let pickupQrPayload = null;
  let returnQrPayload = null;

  // Strictly share QR secrets ONLY with the customer owner
  if (isCustomerOwner) {
    if (
      booking.status === 'approved' &&
      pickupStatus === 'active' &&
      booking.handoverQr?.encryptedToken
    ) {
      const rawPickup = decryptToken(booking.handoverQr.encryptedToken);
      if (rawPickup) {
        pickupQrPayload = buildQrPayload(booking._id, rawPickup, 'pickup');
      }
    }

    if (
      isCurrentlyRented &&
      returnStatus === 'active' &&
      booking.returnQr?.encryptedToken
    ) {
      const rawReturn = decryptToken(booking.returnQr.encryptedToken);
      if (rawReturn) {
        returnQrPayload = buildQrPayload(booking._id, rawReturn, 'return');
      }
    }
  }

  const activePurpose = isCurrentlyRented ? 'return' : 'pickup';
  const activePayload = activePurpose === 'return' ? returnQrPayload : pickupQrPayload;
  const activeStatus = activePurpose === 'return' ? returnStatus : pickupStatus;
  const activeQrNode = activePurpose === 'return' ? booking.returnQr : booking.handoverQr;

  return sendSuccess(res, 200, 'Handover QR status retrieved.', {
    bookingId: booking._id,
    bookingStatus: booking.status,
    activePurpose,
    qrStatus: activeStatus,
    qrPayload: activePayload,
    customerOnlyNotice: !isCustomerOwner
      ? 'QR codes are visible only in the customer booking dashboard for security.'
      : null,
    issuedAt: activeQrNode?.issuedAt || null,
    expiresAt: activeQrNode?.expiresAt || null,
    consumedAt: activeQrNode?.consumedAt || null,
    consumedBy: activeQrNode?.consumedBy
      ? {
          _id: activeQrNode.consumedBy._id,
          name: activeQrNode.consumedBy.name,
          email: activeQrNode.consumedBy.email,
        }
      : null,
    pickupQr: {
      purpose: 'pickup',
      status: pickupStatus,
      qrPayload: pickupQrPayload,
      issuedAt: booking.handoverQr?.issuedAt || null,
      expiresAt: booking.handoverQr?.expiresAt || null,
      consumedAt: booking.handoverQr?.consumedAt || null,
    },
    returnQr: {
      purpose: 'return',
      status: returnStatus,
      qrPayload: returnQrPayload,
      issuedAt: booking.returnQr?.issuedAt || null,
      expiresAt: booking.returnQr?.expiresAt || null,
      consumedAt: booking.returnQr?.consumedAt || null,
    },
  });
});

/**
 * POST /api/handover/qr/:bookingId/regenerate
 * Admin revokes the current active QR token and issues a fresh one for the customer dashboard.
 */
const regenerateHandoverQr = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.bookingId);
  if (!booking) {
    throw new ApiError(404, 'Booking not found.');
  }
  if (!canManageBookingHandover(req.user, booking)) {
    throw new ApiError(403, 'You are not authorized to regenerate QR for this booking.');
  }

  let purpose = 'pickup';
  let expectedStatuses = ['approved'];
  let fieldName = 'handoverQr';

  if (booking.status === 'rented' || booking.status === 'active') {
    purpose = 'return';
    expectedStatuses = ['rented', 'active'];
    fieldName = 'returnQr';
  } else if (booking.status !== 'approved') {
    throw new ApiError(
      409,
      `Handover QR can only be regenerated for approved or rented bookings (current status: '${booking.status}').`
    );
  }

  const { handoverQrDoc } = buildHandoverQrState(booking, purpose);

  const updated = await Booking.findOneAndUpdate(
    { _id: booking._id, status: { $in: expectedStatuses } },
    { $set: { [fieldName]: handoverQrDoc } },
    { new: true }
  );
  if (!updated) {
    throw new ApiError(409, 'Booking status changed concurrently before QR regeneration.');
  }

  await recordAudit({
    userId: req.user._id,
    action: 'HANDOVER_QR_REGENERATED',
    entityType: 'Booking',
    entityId: updated._id,
    description: `Single-use ${purpose} QR regenerated for booking ${updated._id} (visible to customer).`,
  });

  return sendSuccess(
    res,
    200,
    `New single-use ${purpose} QR generated for the customer dashboard.`,
    {
      bookingId: updated._id,
      purpose,
      qrStatus: 'active',
      issuedAt: handoverQrDoc.issuedAt,
      expiresAt: handoverQrDoc.expiresAt,
    }
  );
});

/**
 * POST /api/handover/qr/verify
 * Admin previews a scanned Pickup or Return QR payload without consuming it.
 */
const verifyHandoverQr = asyncHandler(async (req, res) => {
  await expireOverdueUnpickedBookings();

  const parsed = parseQrCredentials(req.body || {});
  if (!parsed.valid) {
    throw new ApiError(400, parsed.message);
  }

  const booking = await Booking.findById(parsed.bookingId)
    .select('+handoverQr.tokenHash +returnQr.tokenHash')
    .populate('customerId', 'name email phone')
    .populate('equipmentId', 'name category brand model pricePerDay lateFeePerDay images location status')
    .populate('operatorId', 'name email phone')
    .populate('handoverQr.consumedBy', 'name email role')
    .populate('returnQr.consumedBy', 'name email role')
    .lean();

  if (!booking) {
    throw new ApiError(404, 'Booking not found.');
  }
  if (!canManageBookingHandover(req.user, booking)) {
    throw new ApiError(403, 'You are not authorized to verify handover for this booking.');
  }

  const incomingHash = hashToken(parsed.token);
  const purpose = resolveQrPurposeForBooking(booking, parsed, incomingHash);
  const qrNode = purpose === 'return' ? booking.returnQr : booking.handoverQr;

  const storedHash = qrNode ? qrNode.tokenHash : null;
  if (!storedHash || !tokensEqual(incomingHash, storedHash)) {
    throw new ApiError(401, `Invalid ${purpose} QR token.`);
  }

  if (booking.handoverQr) delete booking.handoverQr.tokenHash;
  if (booking.returnQr) delete booking.returnQr.tokenHash;

  const handover = await HandoverRecord.findOne({ bookingId: booking._id })
    .populate('operatorId', 'name email')
    .populate('verifiedByAdminId', 'name email')
    .populate('returnVerifiedByAdminId', 'name email')
    .lean();

  if (booking.status === 'expired') {
    throw new ApiError(410, 'This booking has expired and can no longer be scanned.');
  }
  if (booking.status === 'cancelled' || qrNode?.status === 'revoked') {
    throw new ApiError(409, 'Handover QR token has been revoked.');
  }

  const now = new Date();
  if (purpose === 'pickup') {
    const alreadyCompleted =
      qrNode?.status === 'consumed' ||
      ['rented', 'active', 'returned', 'inspected', 'completed'].includes(booking.status) ||
      Boolean(handover);

    if (!alreadyCompleted && booking.status !== 'approved') {
      throw new ApiError(409, `Booking cannot be picked up while status is '${booking.status}'.`);
    }
    if (!alreadyCompleted && (!qrNode?.expiresAt || new Date(qrNode.expiresAt) <= now)) {
      throw new ApiError(410, 'Pickup QR token has expired.');
    }

    return sendSuccess(
      res,
      200,
      alreadyCompleted
        ? 'Handover has already been completed.'
        : 'Pickup QR verified and ready for equipment release.',
      {
        purpose: 'pickup',
        valid: !alreadyCompleted,
        alreadyCompleted,
        warning: alreadyCompleted ? 'Handover has already been completed.' : null,
        booking,
        handover,
      }
    );
  }

  // Return QR verification
  const returnAlreadyCompleted =
    qrNode?.status === 'consumed' ||
    ['returned', 'inspected', 'completed'].includes(booking.status) ||
    Boolean(handover?.returnDate);

  if (!returnAlreadyCompleted && !['rented', 'active'].includes(booking.status)) {
    throw new ApiError(409, `Booking cannot be returned while status is '${booking.status}'.`);
  }
  if (!returnAlreadyCompleted && (!qrNode?.expiresAt || new Date(qrNode.expiresAt) <= now)) {
    throw new ApiError(410, 'Return QR token has expired.');
  }

  const estimatedSettlement = calculateReturnSettlement(booking, now, 0);

  return sendSuccess(
    res,
    200,
    returnAlreadyCompleted
      ? 'Return handover has already been completed.'
      : 'Return QR verified and ready for inspection.',
    {
      purpose: 'return',
      valid: !returnAlreadyCompleted,
      alreadyCompleted: returnAlreadyCompleted,
      warning: returnAlreadyCompleted ? 'Return handover has already been completed.' : null,
      estimatedSettlement,
      booking,
      handover,
    }
  );
});

/**
 * POST /api/handover/qr/scan
 * Admin scans Customer's Pickup QR:
 * - Validates purpose === 'pickup', hash, expiry, non-cancelled, status === 'approved'
 * - Atomically marks Pickup QR consumed, moves booking approved -> rented, and issues Return QR
 * - Saves pickup inspection condition, optional photos, remarks, and checklist
 */
const scanHandoverQr = asyncHandler(async (req, res) => {
  let uploadedUrls = [];
  try {
    await expireOverdueUnpickedBookings();

    const parsed = parseQrCredentials(req.body || {});
    if (!parsed.valid) {
      throw new ApiError(400, parsed.message);
    }

    if (parsed.purpose === 'return') {
      throw new ApiError(400, 'This QR code is for equipment return, not pickup.');
    }

    uploadedUrls = await finalizeUploadedImages(req.files, 'handovers');

    const {
      pickupCondition = 'Verified via QR handover inspection in good working condition.',
      pickupNotes = '',
      checklist = [],
      accessoriesChecklist = [],
    } = req.body || {};

    const incomingHash = hashToken(parsed.token);
    let scanResult;

    try {
      scanResult = await withOptionalTransaction(async (session) => {
        const booking = await Booking.findById(parsed.bookingId)
          .select('+handoverQr.tokenHash +returnQr.tokenHash')
          .session(session || null);

        if (!booking) {
          throw new ApiError(404, 'Booking not found.');
        }
        if (!canManageBookingHandover(req.user, booking)) {
          throw new ApiError(403, 'You are not authorized to complete handover for this booking.');
        }

        if (booking.returnQr?.tokenHash && tokensEqual(incomingHash, booking.returnQr.tokenHash)) {
          throw new ApiError(400, 'This QR code is for equipment return, not pickup.');
        }

        const storedHash = booking.handoverQr ? booking.handoverQr.tokenHash : null;
        if (!storedHash || !tokensEqual(incomingHash, storedHash)) {
          throw new ApiError(401, 'Invalid handover QR token.');
        }

        const now = new Date();
        if (booking.status === 'expired') {
          throw new ApiError(410, 'Booking has expired and pickup QR is no longer valid.');
        }
        if (booking.handoverQr?.status === 'revoked' || booking.status === 'cancelled') {
          throw new ApiError(409, 'Handover QR token has been revoked.');
        }
        if (
          booking.handoverQr?.status === 'consumed' ||
          ['rented', 'active', 'returned', 'inspected', 'completed'].includes(booking.status)
        ) {
          throw new ApiError(409, 'Handover has already been completed.');
        }
        if (booking.status !== 'approved') {
          throw new ApiError(
            409,
            `Booking must be approved before handover (current status: '${booking.status}').`
          );
        }
        if (!booking.handoverQr?.expiresAt || new Date(booking.handoverQr.expiresAt) <= now) {
          throw new ApiError(410, 'Handover QR token has expired.');
        }

        const { handoverQrDoc: returnQrDoc } = buildHandoverQrState(booking, 'return');

        // Atomic conditional update: only the very first valid scan transitions approved -> rented
        const updatedBooking = await Booking.findOneAndUpdate(
          {
            _id: booking._id,
            status: 'approved',
            'handoverQr.status': 'active',
            'handoverQr.tokenHash': incomingHash,
            'handoverQr.expiresAt': { $gt: now },
          },
          {
            $set: {
              status: 'rented',
              rentedAt: now,
              'handoverQr.status': 'consumed',
              'handoverQr.consumedAt': now,
              'handoverQr.consumedBy': req.user._id,
              'handoverQr.encryptedToken': null,
              returnQr: returnQrDoc,
            },
          },
          { new: true, session: session || undefined }
        );

        if (!updatedBooking) {
          const latest = await Booking.findById(booking._id).session(session || null).lean();
          if (latest && (latest.handoverQr?.status === 'revoked' || latest.status === 'cancelled')) {
            throw new ApiError(409, 'Handover QR token has been revoked.');
          }
          if (latest && latest.handoverQr?.expiresAt && new Date(latest.handoverQr.expiresAt) <= now) {
            throw new ApiError(410, 'Handover QR token has expired.');
          }
          throw new ApiError(409, 'Handover has already been completed.');
        }

        const existingHandover = await HandoverRecord.findOne({ bookingId: booking._id }).session(
          session || null
        );
        if (existingHandover) {
          throw new ApiError(409, 'Handover has already been completed.');
        }

        const createdList = await HandoverRecord.create(
          [
            {
              bookingId: booking._id,
              operatorId: req.user._id,
              verifiedByAdminId: req.user._id,
              handoverMethod: 'qr',
              pickupCondition: String(pickupCondition).trim(),
              pickupNotes: typeof pickupNotes === 'string' ? pickupNotes.trim() : '',
              pickupImages: uploadedUrls,
              checklist: sanitizeChecklist(checklist),
              accessoriesChecklist: sanitizeAccessoriesChecklist(
                accessoriesChecklist,
                booking.accessories
              ),
              pickupDate: now,
            },
          ],
          session ? { session } : {}
        );
        const handover = createdList[0];

        await recordAudit({
          userId: req.user._id,
          action: 'EQUIPMENT_QR_HANDOVER',
          entityType: 'HandoverRecord',
          entityId: handover._id,
          description: `Single-use pickup QR scanned for booking ${booking._id} by ${req.user.email}. Booking is now rented and return QR issued.`,
          session,
        });

        return { bookingId: updatedBooking._id, handoverId: handover._id, handoverDate: now };
      });
    } catch (err) {
      if (err && err.code === 11000) {
        throw new ApiError(409, 'Handover has already been completed.');
      }
      throw err;
    }

    const populatedBooking = await Booking.findById(scanResult.bookingId)
      .populate('customerId', 'name email phone')
      .populate('equipmentId', 'name category brand model pricePerDay lateFeePerDay images location')
      .populate('operatorId', 'name email phone')
      .populate('handoverQr.consumedBy', 'name email role')
      .lean();

    const populatedHandover = await HandoverRecord.findById(scanResult.handoverId)
      .populate('operatorId', 'name email')
      .populate('verifiedByAdminId', 'name email')
      .lean();

    return sendSuccess(res, 200, 'Pickup QR handover completed. Rental is now rented and return QR issued to customer.', {
      booking: populatedBooking,
      handover: populatedHandover,
      handoverDate: scanResult.handoverDate,
      recordedBy: {
        _id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
      },
    });
  } catch (err) {
    await safeDeleteFiles(req.files);
    await safeDeleteFiles(uploadedUrls);
    throw err;
  }
});

/**
 * POST /api/handover/qr/return-scan
 * Admin scans Customer's Return QR:
 * - Validates purpose === 'return', hash, expiry, status in ['rented', 'active']
 * - Atomically marks Return QR consumed, computes late fees + digital receipt, records return inspection
 * - If damageReported is true, locks Equipment to 'maintenance' until cleared by Admin
 */
const scanReturnQr = asyncHandler(async (req, res) => {
  let uploadedUrls = [];
  try {
    const parsed = parseQrCredentials(req.body || {});
    if (!parsed.valid) {
      throw new ApiError(400, parsed.message);
    }

    if (parsed.purpose === 'pickup') {
      throw new ApiError(400, 'This QR code is for equipment pickup, not return.');
    }

    uploadedUrls = await finalizeUploadedImages(req.files, 'handovers');

    const {
      returnCondition = 'Returned and inspected via QR handover.',
      returnNotes = '',
      checklist = [],
      accessoriesChecklist = [],
      damageReported = false,
      damageSeverity = 'minor',
      damageSummary = '',
      damageFeeAmount = 0,
      markCompleted = false,
    } = req.body || {};

    const hasDamage = damageReported === true || damageReported === 'true';
    const shouldComplete = (markCompleted === true || markCompleted === 'true') && !hasDamage;
    const incomingHash = hashToken(parsed.token);

    const result = await withOptionalTransaction(async (session) => {
      const booking = await Booking.findById(parsed.bookingId)
        .select('+handoverQr.tokenHash +returnQr.tokenHash')
        .session(session || null);

      if (!booking) {
        throw new ApiError(404, 'Booking not found.');
      }
      if (!canManageBookingHandover(req.user, booking)) {
        throw new ApiError(403, 'You are not authorized to complete return for this booking.');
      }

      if (booking.handoverQr?.tokenHash && tokensEqual(incomingHash, booking.handoverQr.tokenHash)) {
        throw new ApiError(400, 'This QR code is for equipment pickup, not return.');
      }

      const storedHash = booking.returnQr ? booking.returnQr.tokenHash : null;
      if (!storedHash || !tokensEqual(incomingHash, storedHash)) {
        throw new ApiError(401, 'Invalid return QR token.');
      }

      if (booking.returnQr?.status === 'revoked' || booking.status === 'cancelled') {
        throw new ApiError(409, 'Return QR token has been revoked.');
      }

      if (
        booking.returnQr?.status === 'consumed' ||
        ['returned', 'inspected', 'completed'].includes(booking.status)
      ) {
        throw new ApiError(409, 'Return handover has already been completed.');
      }

      if (!['rented', 'active'].includes(booking.status)) {
        throw new ApiError(
          409,
          `Booking must be rented before return scan (current status: '${booking.status}').`
        );
      }

      const now = new Date();
      if (!booking.returnQr?.expiresAt || new Date(booking.returnQr.expiresAt) <= now) {
        throw new ApiError(410, 'Return QR token has expired.');
      }

      const handover = await HandoverRecord.findOne({ bookingId: booking._id }).session(
        session || null
      );
      if (!handover) {
        throw new ApiError(404, 'Pickup handover record must exist before scanning return.');
      }
      if (handover.returnDate) {
        throw new ApiError(409, 'Return handover has already been completed.');
      }

      const settlement = calculateReturnSettlement(booking, now, damageFeeAmount);
      const receipt = buildReceiptMetadata(booking._id, now);
      const targetStatus = shouldComplete ? 'completed' : 'inspected';

      const setFields = {
        status: targetStatus,
        returnedAt: now,
        inspectedAt: now,
        totalAmount: settlement.finalTotalAmount,
        pricingBreakdown: settlement.pricingBreakdown,
        receipt,
        'returnQr.status': 'consumed',
        'returnQr.consumedAt': now,
        'returnQr.consumedBy': req.user._id,
        'returnQr.encryptedToken': null,
      };
      if (shouldComplete) {
        setFields.completedAt = now;
      }

      const updatedBooking = await Booking.findOneAndUpdate(
        {
          _id: booking._id,
          status: { $in: ['rented', 'active'] },
          'returnQr.status': 'active',
          'returnQr.tokenHash': incomingHash,
          'returnQr.expiresAt': { $gt: now },
        },
        { $set: setFields },
        { new: true, session: session || undefined }
      );

      if (!updatedBooking) {
        throw new ApiError(409, 'Return handover has already been completed.');
      }

      handover.returnMethod = 'qr';
      handover.returnVerifiedByAdminId = req.user._id;
      handover.returnCondition = String(returnCondition).trim();
      handover.returnNotes = typeof returnNotes === 'string' ? returnNotes.trim() : '';
      handover.returnChecklist = sanitizeChecklist(checklist);
      handover.returnAccessoriesChecklist = sanitizeAccessoriesChecklist(
        accessoriesChecklist,
        booking.accessories
      );
      handover.damageReported = hasDamage;
      handover.damageSummary = hasDamage
        ? String(damageSummary || returnCondition).trim()
        : '';
      if (uploadedUrls.length > 0) {
        handover.returnImages = [...(handover.returnImages || []), ...uploadedUrls].slice(0, 5);
      }
      handover.returnDate = now;
      await handover.save({ session: session || undefined });

      let createdDamageReport = null;
      if (hasDamage) {
        const damageDesc =
          String(damageSummary || '').trim() ||
          `Return inspection damage noted: ${String(returnCondition).trim()}`;
        const reportList = await DamageReport.create(
          [
            {
              bookingId: booking._id,
              equipmentId: booking.equipmentId,
              operatorId: booking.operatorId,
              description: damageDesc,
              severity: ['minor', 'moderate', 'severe'].includes(damageSeverity)
                ? damageSeverity
                : 'minor',
              images: uploadedUrls,
              status: 'open',
            },
          ],
          session ? { session } : {}
        );
        createdDamageReport = reportList[0];

        // Lock damaged equipment until cleared by admin
        await Equipment.findByIdAndUpdate(
          booking.equipmentId,
          {
            $set: {
              status: 'maintenance',
              condition: 'maintenance',
              damageLockReason: damageDesc,
            },
          },
          session ? { session } : {}
        );
      }

      await recordAudit({
        userId: req.user._id,
        action: 'EQUIPMENT_RETURN_QR_SCANNED',
        entityType: 'HandoverRecord',
        entityId: handover._id,
        description: `Return QR scanned for booking ${booking._id} (status: ${targetStatus}, lateDays: ${settlement.pricingBreakdown.lateDays}, lateFee: ${settlement.pricingBreakdown.lateFeeAmount}, damageReported: ${hasDamage}).`,
        session,
      });

      return {
        bookingId: updatedBooking._id,
        handoverId: handover._id,
        damageReport: createdDamageReport,
        returnDate: now,
      };
    });

    const populatedBooking = await Booking.findById(result.bookingId)
      .populate('customerId', 'name email phone')
      .populate('equipmentId', 'name category brand model pricePerDay lateFeePerDay images location status')
      .populate('operatorId', 'name email phone')
      .lean();

    const populatedHandover = await HandoverRecord.findById(result.handoverId)
      .populate('operatorId', 'name email')
      .populate('verifiedByAdminId', 'name email')
      .populate('returnVerifiedByAdminId', 'name email')
      .lean();

    return sendSuccess(
      res,
      200,
      hasDamage
        ? 'Return QR scanned. Damage reported and equipment locked in maintenance until cleared by admin.'
        : 'Return QR scan completed and rental receipt generated.',
      {
        booking: populatedBooking,
        handover: populatedHandover,
        damageReport: result.damageReport,
        returnDate: result.returnDate,
        recordedBy: {
          _id: req.user._id,
          name: req.user.name,
          email: req.user.email,
          role: req.user.role,
        },
      }
    );
  } catch (err) {
    await safeDeleteFiles(req.files);
    await safeDeleteFiles(uploadedUrls);
    throw err;
  }
});

/**
 * GET /api/handover/:bookingId
 * View handover details for one booking.
 */
const getHandoverByBookingId = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.bookingId).lean();
  if (!booking) {
    throw new ApiError(404, 'Booking not found.');
  }
  if (!canViewBookingHandover(req.user, booking)) {
    throw new ApiError(403, 'You are not authorized to view this handover record.');
  }

  const handover = await HandoverRecord.findOne({ bookingId: booking._id })
    .populate('operatorId', 'name email')
    .populate('verifiedByAdminId', 'name email')
    .populate('returnVerifiedByAdminId', 'name email')
    .lean();

  if (!handover) {
    throw new ApiError(404, 'No handover record found for this booking yet.');
  }

  return sendSuccess(res, 200, 'Handover record fetched successfully.', { handover });
});

/**
 * PATCH /api/handover/:bookingId/return
 * Manual return inspection fallback (moves rented/active -> returned/inspected/completed).
 */
const recordReturn = asyncHandler(async (req, res) => {
  let uploadedUrls = [];
  try {
    const {
      returnCondition,
      returnNotes = '',
      markCompleted,
      damageReported = false,
      damageSeverity = 'minor',
      damageSummary = '',
      damageFeeAmount = 0,
    } = req.body;
    uploadedUrls = await finalizeUploadedImages(req.files, 'handovers');
    const hasDamage = damageReported === true || damageReported === 'true';

    const result = await withOptionalTransaction(async (session) => {
      const booking = await Booking.findById(req.params.bookingId).session(session || null);
      if (!booking) {
        throw new ApiError(404, 'Booking not found.');
      }
      if (!canManageBookingHandover(req.user, booking)) {
        throw new ApiError(403, 'You are not authorized to record return for this booking.');
      }

      assertValidTransition(booking.status, 'returned');

      const handover = await HandoverRecord.findOne({ bookingId: booking._id }).session(
        session || null
      );
      if (!handover) {
        throw new ApiError(404, 'Pickup handover record must exist before recording a return.');
      }

      const now = new Date();
      const targetStatus =
        (markCompleted === true || markCompleted === 'true') && !hasDamage
          ? 'completed'
          : 'returned';
      const settlement = calculateReturnSettlement(booking, now, damageFeeAmount);
      const receipt = buildReceiptMetadata(booking._id, now);

      const setFields = {
        status: targetStatus,
        returnedAt: now,
        inspectedAt: now,
        totalAmount: settlement.finalTotalAmount,
        pricingBreakdown: settlement.pricingBreakdown,
        receipt,
      };
      if (targetStatus === 'completed') {
        setFields.completedAt = now;
      }
      if (booking.returnQr && booking.returnQr.status === 'active') {
        setFields['returnQr.status'] = 'consumed';
        setFields['returnQr.consumedAt'] = now;
        setFields['returnQr.consumedBy'] = req.user._id;
        setFields['returnQr.encryptedToken'] = null;
      }

      const updatedBooking = await Booking.findOneAndUpdate(
        { _id: booking._id, status: { $in: ['rented', 'active'] } },
        { $set: setFields },
        { new: true, session: session || undefined }
      );
      if (!updatedBooking) {
        throw new ApiError(409, 'Booking status changed concurrently before return inspection.');
      }

      handover.returnMethod = 'manual';
      handover.returnVerifiedByAdminId = req.user._id;
      handover.returnCondition = returnCondition.trim();
      handover.returnNotes = returnNotes ? returnNotes.trim() : '';
      handover.damageReported = hasDamage;
      handover.damageSummary = hasDamage
        ? String(damageSummary || returnCondition).trim()
        : '';
      if (uploadedUrls.length > 0) {
        handover.returnImages = [...handover.returnImages, ...uploadedUrls].slice(0, 5);
      }
      handover.returnDate = now;
      await handover.save({ session: session || undefined });

      if (hasDamage) {
        const damageDesc =
          String(damageSummary || '').trim() ||
          `Return inspection damage noted: ${returnCondition.trim()}`;
        await DamageReport.create(
          [
            {
              bookingId: booking._id,
              equipmentId: booking.equipmentId,
              operatorId: booking.operatorId,
              description: damageDesc,
              severity: ['minor', 'moderate', 'severe'].includes(damageSeverity)
                ? damageSeverity
                : 'minor',
              images: uploadedUrls,
              status: 'open',
            },
          ],
          session ? { session } : {}
        );
        await Equipment.findByIdAndUpdate(
          booking.equipmentId,
          {
            $set: {
              status: 'maintenance',
              condition: 'maintenance',
              damageLockReason: damageDesc,
            },
          },
          session ? { session } : {}
        );
      }

      await recordAudit({
        userId: req.user._id,
        action: 'EQUIPMENT_RETURNED',
        entityType: 'HandoverRecord',
        entityId: handover._id,
        description: `Equipment return inspection recorded for booking ${booking._id} (status: ${targetStatus}).`,
        session,
      });

      return { handover, booking: updatedBooking };
    });

    return sendSuccess(res, 200, 'Equipment return inspection recorded.', result);
  } catch (err) {
    await safeDeleteFiles(req.files);
    await safeDeleteFiles(uploadedUrls);
    throw err;
  }
});

module.exports = {
  recordPickup,
  getHandoverQr,
  regenerateHandoverQr,
  verifyHandoverQr,
  scanHandoverQr,
  scanReturnQr,
  getHandoverByBookingId,
  recordReturn,
};
