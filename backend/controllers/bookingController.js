const Booking = require('../models/Booking');
const Equipment = require('../models/Equipment');
const Accessory = require('../models/Accessory');
const HandoverRecord = require('../models/HandoverRecord');
const DamageReport = require('../models/DamageReport');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { recordAudit } = require('../services/auditService');
const {
  withEquipmentLock,
  withOptionalTransaction,
  calculateRentalDays,
  buildInitialPricingBreakdown,
  buildReceiptMetadata,
  expireOverdueUnpickedBookings,
  getReservedQuantity,
  assertValidTransition,
} = require('../services/bookingService');
const { buildHandoverQrState } = require('../services/handoverQrService');

/**
 * Helper: Load the equipment item. Inside a MongoDB transaction, increment bookingLockSeq
 * so MongoDB locks the equipment document until this booking/approval finishes.
 */
async function loadAndLockEquipment(equipmentId, session, hasTransaction) {
  if (!hasTransaction) {
    const equipment = await Equipment.findById(equipmentId).session(session || null);
    if (!equipment) {
      throw new ApiError(404, 'Equipment not found.');
    }
    return equipment;
  }

  const lockedEquipment = await Equipment.findOneAndUpdate(
    { _id: equipmentId, status: 'available' },
    { $inc: { bookingLockSeq: 1 } },
    { session, new: true }
  );

  if (lockedEquipment) {
    return lockedEquipment;
  }

  const existingEquipment = await Equipment.findById(equipmentId).session(session || null);
  if (!existingEquipment) {
    throw new ApiError(404, 'Equipment not found.');
  }

  throw new ApiError(
    409,
    `Equipment '${existingEquipment.name}' is currently ${existingEquipment.status} and cannot be booked.`
  );
}

/**
 * Helper: Validate selected camera accessories on the server and snapshot their prices.
 */
async function buildAccessorySnapshots(accessoryIds, equipment, session) {
  const uniqueIds = Array.from(new Set(accessoryIds || []));
  if (uniqueIds.length === 0) {
    return [];
  }

  if (equipment.category !== 'Cameras') {
    throw new ApiError(400, 'Accessories and camera lenses can only be added to Cameras bookings.');
  }

  const foundAccessories = await Accessory.find({ _id: { $in: uniqueIds } }).session(
    session || null
  );
  if (foundAccessories.length !== uniqueIds.length) {
    throw new ApiError(404, 'One or more selected accessories were not found.');
  }

  const snapshots = [];
  for (const id of uniqueIds) {
    const acc = foundAccessories.find((item) => item._id.toString() === id);

    if (!acc || acc.status !== 'available') {
      throw new ApiError(409, `Accessory '${acc ? acc.name : id}' is currently unavailable.`);
    }

    if (!Accessory.isCompatibleWith(acc, equipment)) {
      throw new ApiError(400, `Accessory '${acc.name}' is not compatible with '${equipment.name}'.`);
    }

    snapshots.push({
      accessoryId: acc._id,
      name: acc.name,
      pricePerDaySnapshot: acc.pricePerDay,
    });
  }

  return snapshots;
}

/**
 * POST /api/bookings
 * Customer submits a booking request. Server validates dates, availability, accessories, and price.
 */
const createBooking = asyncHandler(async (req, res) => {
  const { equipmentId, startDate, endDate, quantity = 1, notes = '', accessoryIds = [] } = req.body;
  const start = new Date(startDate);
  const end = new Date(endDate);
  const requestedQty = Number(quantity);

  const createdBooking = await withEquipmentLock(equipmentId, async () => {
    return withOptionalTransaction(async (session, hasTx) => {
      await expireOverdueUnpickedBookings({ equipmentId, session });
      const equipment = await loadAndLockEquipment(equipmentId, session, hasTx);

      if (equipment.status !== 'available') {
        throw new ApiError(
          409,
          `Equipment '${equipment.name}' is currently ${equipment.status} and cannot be booked.`
        );
      }

      if (equipment.operatorId.toString() === req.user._id.toString()) {
        throw new ApiError(400, 'You cannot book your own equipment.');
      }

      const accessorySnapshots = await buildAccessorySnapshots(accessoryIds, equipment, session);

      const reservedQty = await getReservedQuantity({
        equipmentId: equipment._id,
        startDate: start,
        endDate: end,
        session,
      });

      const availableQty = equipment.quantity - reservedQty;
      if (requestedQty > availableQty) {
        throw new ApiError(
          409,
          `Insufficient availability for the selected dates. Requested ${requestedQty}, available ${Math.max(0, availableQty)}.`
        );
      }

      const days = calculateRentalDays(start, end);
      const pricing = buildInitialPricingBreakdown({
        days,
        quantity: requestedQty,
        pricePerDay: equipment.pricePerDay,
        lateFeePerDayPerUnit: equipment.lateFeePerDay,
        accessorySnapshots,
      });

      const bookingPayload = {
        customerId: req.user._id,
        equipmentId: equipment._id,
        operatorId: equipment.operatorId,
        startDate: start,
        endDate: end,
        quantity: requestedQty,
        pricePerDaySnapshot: equipment.pricePerDay,
        lateFeeRateSnapshot: pricing.lateFeeRateSnapshot,
        accessories: accessorySnapshots,
        totalAmount: pricing.totalAmount,
        pricingBreakdown: pricing.pricingBreakdown,
        notes: notes ? notes.trim() : '',
        status: 'pending',
      };

      const createdList = await Booking.create([bookingPayload], session ? { session } : {});
      const created = createdList[0];

      if (!hasTx) {
        const totalReservedNow = await getReservedQuantity({
          equipmentId: equipment._id,
          startDate: start,
          endDate: end,
        });

        if (totalReservedNow > equipment.quantity) {
          await Booking.deleteOne({ _id: created._id });
          throw new ApiError(
            409,
            'Equipment availability changed concurrently. Please retry with fewer units or different dates.'
          );
        }
      }

      const dateRangeText = `${start.toISOString().slice(0, 10)} to ${end.toISOString().slice(0, 10)}`;
      const addonText =
        accessorySnapshots.length > 0 ? ` with ${accessorySnapshots.length} accessory add-on(s)` : '';

      await recordAudit({
        userId: req.user._id,
        action: 'BOOKING_CREATED',
        entityType: 'Booking',
        entityId: created._id,
        description: `Customer booked ${requestedQty} unit(s) of '${equipment.name}'${addonText} (${dateRangeText}).`,
        session,
      });

      return created;
    });
  });

  const populated = await Booking.findById(createdBooking._id)
    .populate('equipmentId', 'name category brand model pricePerDay lateFeePerDay images location')
    .populate('operatorId', 'name email phone')
    .populate('customerId', 'name email phone');

  return sendSuccess(res, 201, 'Booking request submitted successfully.', {
    booking: populated,
  });
});

/**
 * GET /api/bookings/my-bookings
 * Customer views their own booking history and lifecycle statuses.
 */
const getMyBookings = asyncHandler(async (req, res) => {
  await expireOverdueUnpickedBookings();

  const { status, page = 1, limit = 20 } = req.query;
  const filter = { customerId: req.user._id };

  if (status && Booking.BOOKING_STATUSES.includes(status)) {
    filter.status = status;
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const bookings = await Booking.find(filter)
    .populate('equipmentId', 'name category brand model pricePerDay lateFeePerDay images location condition status')
    .populate('operatorId', 'name email phone')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum)
    .lean();

  const totalItems = await Booking.countDocuments(filter);

  return sendSuccess(res, 200, 'Customer bookings fetched successfully.', {
    bookings,
    pagination: {
      page: pageNum,
      limit: limitNum,
      totalItems,
      totalPages: Math.ceil(totalItems / limitNum) || 1,
    },
  });
});

/**
 * GET /api/bookings
 * Operators see bookings for their equipment; Admins see all bookings.
 */
const listBookings = asyncHandler(async (req, res) => {
  await expireOverdueUnpickedBookings();

  const { status, page = 1, limit = 20 } = req.query;
  const filter = {};

  if (req.user.role === 'operator') {
    filter.operatorId = req.user._id;
  }
  if (status && Booking.BOOKING_STATUSES.includes(status)) {
    filter.status = status;
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const bookings = await Booking.find(filter)
    .populate('customerId', 'name email phone')
    .populate('equipmentId', 'name category pricePerDay lateFeePerDay images location status')
    .populate('operatorId', 'name email phone')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum)
    .lean();

  const totalItems = await Booking.countDocuments(filter);

  return sendSuccess(res, 200, 'Bookings fetched successfully.', {
    bookings,
    pagination: {
      page: pageNum,
      limit: limitNum,
      totalItems,
      totalPages: Math.ceil(totalItems / limitNum) || 1,
    },
  });
});

/**
 * GET /api/bookings/:id
 * Fetch full details for one booking (only customer owner, equipment operator, or admin).
 */
const getBookingById = asyncHandler(async (req, res) => {
  await expireOverdueUnpickedBookings();

  const booking = await Booking.findById(req.params.id)
    .populate('customerId', 'name email phone')
    .populate('equipmentId', 'name category brand model description pricePerDay lateFeePerDay images location condition status')
    .populate('operatorId', 'name email phone')
    .lean();

  if (!booking) {
    throw new ApiError(404, 'Booking not found.');
  }

  const userId = req.user._id.toString();
  const isCustomerOwner = booking.customerId?._id?.toString() === userId;
  const isOperatorOwner = booking.operatorId?._id?.toString() === userId;
  const isAdmin = req.user.role === 'admin';

  if (!isCustomerOwner && !isOperatorOwner && !isAdmin) {
    throw new ApiError(403, 'You are not authorized to view this booking.');
  }

  const handoverRecord = await HandoverRecord.findOne({ bookingId: booking._id })
    .populate('operatorId', 'name email')
    .populate('verifiedByAdminId', 'name email')
    .populate('returnVerifiedByAdminId', 'name email')
    .lean();

  const damageReports = await DamageReport.find({ bookingId: booking._id })
    .sort({ createdAt: -1 })
    .lean();

  return sendSuccess(res, 200, 'Booking details fetched successfully.', {
    booking,
    handoverRecord,
    damageReports,
  });
});

/**
 * GET /api/bookings/:id/receipt
 * Return itemized rental charges, late fee calculation, and digital receipt summary.
 */
const getBookingReceipt = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id)
    .populate('customerId', 'name email phone')
    .populate('equipmentId', 'name category brand model pricePerDay lateFeePerDay location')
    .populate('operatorId', 'name email phone')
    .lean();

  if (!booking) {
    throw new ApiError(404, 'Booking not found.');
  }

  const userId = req.user._id.toString();
  const allowed =
    req.user.role === 'admin' ||
    booking.customerId?._id?.toString() === userId ||
    booking.operatorId?._id?.toString() === userId;

  if (!allowed) {
    throw new ApiError(403, 'You are not authorized to view this rental receipt.');
  }

  const handoverRecord = await HandoverRecord.findOne({ bookingId: booking._id })
    .populate('verifiedByAdminId', 'name email')
    .populate('returnVerifiedByAdminId', 'name email')
    .lean();

  const plannedDays =
    booking.pricingBreakdown?.plannedDays ||
    calculateRentalDays(new Date(booking.startDate), new Date(booking.endDate));
  const baseRentalAmount =
    booking.pricingBreakdown?.baseRentalAmount ||
    Number((plannedDays * booking.quantity * booking.pricePerDaySnapshot).toFixed(2));
  const accessoriesAmount =
    booking.pricingBreakdown?.accessoriesAmount ||
    Number(
      (
        plannedDays *
        (booking.accessories || []).reduce((sum, a) => sum + Number(a.pricePerDaySnapshot || 0), 0)
      ).toFixed(2)
    );
  const lateDays = booking.pricingBreakdown?.lateDays || 0;
  const lateFeePerDay =
    booking.pricingBreakdown?.lateFeePerDay ||
    booking.lateFeeRateSnapshot ||
    Math.round(booking.pricePerDaySnapshot * 1.5 * booking.quantity);
  const lateFeeAmount = booking.pricingBreakdown?.lateFeeAmount || 0;
  const damageFeeAmount = booking.pricingBreakdown?.damageFeeAmount || 0;
  const finalTotalAmount = booking.pricingBreakdown?.finalTotalAmount || booking.totalAmount;

  const fallbackReceipt = buildReceiptMetadata(booking._id, booking.returnedAt || booking.createdAt);

  return sendSuccess(res, 200, 'Digital rental receipt fetched successfully.', {
    receipt: {
      receiptNumber: booking.receipt?.receiptNumber || fallbackReceipt.receiptNumber,
      issuedAt: booking.receipt?.issuedAt || booking.returnedAt || booking.updatedAt,
      bookingId: booking._id,
      status: booking.status,
      customer: booking.customerId,
      equipment: booking.equipmentId,
      quantity: booking.quantity,
      startDate: booking.startDate,
      endDate: booking.endDate,
      pickupDate: handoverRecord?.pickupDate || booking.rentedAt || null,
      returnDate: handoverRecord?.returnDate || booking.returnedAt || null,
      accessories: booking.accessories || [],
      breakdown: {
        plannedDays,
        dailyUnitRate: booking.pricePerDaySnapshot,
        baseRentalAmount,
        accessoriesAmount,
        lateDays,
        lateFeePerDay,
        lateFeeAmount,
        damageFeeAmount,
        finalTotalAmount,
      },
      inspection: handoverRecord
        ? {
            pickupCondition: handoverRecord.pickupCondition,
            returnCondition: handoverRecord.returnCondition,
            damageReported: handoverRecord.damageReported,
            damageSummary: handoverRecord.damageSummary,
          }
        : null,
    },
  });
});

/**
 * PATCH /api/bookings/:id/approve
 * Approve a pending booking atomically (with per-equipment concurrency lock) and issue Pickup QR.
 */
const approveBooking = asyncHandler(async (req, res) => {
  const existingTarget = await Booking.findById(req.params.id).select('equipmentId').lean();
  if (!existingTarget) {
    throw new ApiError(404, 'Booking not found.');
  }

  const updatedBooking = await withEquipmentLock(existingTarget.equipmentId, async () => {
    return withOptionalTransaction(async (session, hasTx) => {
      await expireOverdueUnpickedBookings({ equipmentId: existingTarget.equipmentId, session });

      const booking = await Booking.findById(req.params.id).session(session || null);
      if (!booking) {
        throw new ApiError(404, 'Booking not found.');
      }

      assertValidTransition(booking.status, 'approved');

      const equipment = await loadAndLockEquipment(booking.equipmentId, session, hasTx);
      if (equipment.status !== 'available') {
        throw new ApiError(409, 'Equipment is not available for approval.');
      }

      const reservedExcludingSelf = await getReservedQuantity({
        equipmentId: equipment._id,
        startDate: booking.startDate,
        endDate: booking.endDate,
        excludeBookingId: booking._id,
        statuses: ['approved', 'rented', 'active'],
        session,
      });

      if (reservedExcludingSelf + booking.quantity > equipment.quantity) {
        throw new ApiError(
          409,
          'Cannot approve booking because overlapping reservations exceed inventory.'
        );
      }

      const now = new Date();
      const { handoverQrDoc } = buildHandoverQrState(booking, 'pickup');

      const updated = await Booking.findOneAndUpdate(
        { _id: booking._id, status: 'pending' },
        {
          $set: {
            status: 'approved',
            approvedAt: now,
            handoverQr: handoverQrDoc,
          },
        },
        { new: true, session: session || undefined }
      );

      if (!updated) {
        throw new ApiError(409, 'Booking status changed concurrently and could not be approved.');
      }

      await recordAudit({
        userId: req.user._id,
        action: 'BOOKING_APPROVED',
        entityType: 'Booking',
        entityId: updated._id,
        description: `Booking ${updated._id} approved and customer pickup QR issued.`,
        session,
      });

      return updated;
    });
  });

  return sendSuccess(res, 200, 'Booking approved successfully.', { booking: updatedBooking });
});

/**
 * PATCH /api/bookings/:id/reject
 * Reject a pending booking and release reserved stock.
 */
const rejectBooking = asyncHandler(async (req, res) => {
  const { reason = '' } = req.body || {};

  const booking = await Booking.findById(req.params.id);
  if (!booking) {
    throw new ApiError(404, 'Booking not found.');
  }

  assertValidTransition(booking.status, 'rejected');

  const updated = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'pending' },
    {
      $set: {
        status: 'rejected',
        rejectionReason: typeof reason === 'string' ? reason.trim() : '',
      },
    },
    { new: true }
  );

  if (!updated) {
    throw new ApiError(409, 'Booking status changed concurrently and could not be rejected.');
  }

  await recordAudit({
    userId: req.user._id,
    action: 'BOOKING_REJECTED',
    entityType: 'Booking',
    entityId: updated._id,
    description: `Booking ${updated._id} rejected.`,
  });

  return sendSuccess(res, 200, 'Booking rejected successfully.', { booking: updated });
});

/**
 * PATCH /api/bookings/:id/cancel
 * Customer or Admin cancels a pending/approved booking and revokes any active pickup QR.
 */
const cancelBooking = asyncHandler(async (req, res) => {
  const { reason = '' } = req.body || {};

  const booking = await Booking.findById(req.params.id);
  if (!booking) {
    throw new ApiError(404, 'Booking not found.');
  }

  assertValidTransition(booking.status, 'cancelled');

  const isStarted = new Date() >= new Date(booking.startDate);
  if (booking.status === 'approved' && req.user.role === 'customer' && isStarted) {
    throw new ApiError(
      409,
      'Approved bookings cannot be cancelled once the rental start date has begun.'
    );
  }

  const now = new Date();
  const updateFields = {
    status: 'cancelled',
    cancelledAt: now,
    cancellationReason: typeof reason === 'string' ? reason.trim() : '',
  };

  if (booking.handoverQr && booking.handoverQr.status === 'active') {
    updateFields['handoverQr.status'] = 'revoked';
    updateFields['handoverQr.revokedAt'] = now;
    updateFields['handoverQr.encryptedToken'] = null;
  }

  const updated = await Booking.findOneAndUpdate(
    { _id: booking._id, status: booking.status },
    { $set: updateFields },
    { new: true }
  );

  if (!updated) {
    throw new ApiError(409, 'Booking status changed concurrently and could not be cancelled.');
  }

  await recordAudit({
    userId: req.user._id,
    action: 'BOOKING_CANCELLED',
    entityType: 'Booking',
    entityId: updated._id,
    description: `Booking ${updated._id} cancelled by ${req.user.role}.`,
  });

  return sendSuccess(res, 200, 'Booking cancelled successfully.', { booking: updated });
});

/**
 * PATCH /api/bookings/:id/complete
 * Mark a returned/inspected booking as completed and ensure receipt metadata exists.
 */
const completeBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) {
    throw new ApiError(404, 'Booking not found.');
  }

  assertValidTransition(booking.status, 'completed');

  const now = new Date();
  const updateFields = {
    status: 'completed',
    completedAt: now,
  };

  if (!booking.receipt || !booking.receipt.receiptNumber) {
    updateFields.receipt = buildReceiptMetadata(booking._id, now);
  }

  const updated = await Booking.findOneAndUpdate(
    { _id: booking._id, status: { $in: ['returned', 'inspected'] } },
    { $set: updateFields },
    { new: true }
  );

  if (!updated) {
    throw new ApiError(409, 'Booking status changed concurrently and could not be completed.');
  }

  await recordAudit({
    userId: req.user._id,
    action: 'BOOKING_COMPLETED',
    entityType: 'Booking',
    entityId: updated._id,
    description: `Booking ${updated._id} marked completed.`,
  });

  return sendSuccess(res, 200, 'Booking marked as completed.', { booking: updated });
});

module.exports = {
  createBooking,
  getMyBookings,
  listBookings,
  getBookingById,
  getBookingReceipt,
  approveBooking,
  rejectBooking,
  cancelBooking,
  completeBooking,
};
