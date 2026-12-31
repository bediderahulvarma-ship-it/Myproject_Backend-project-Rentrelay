const Booking = require('../models/Booking');
const Equipment = require('../models/Equipment');
const DamageReport = require('../models/DamageReport');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { recordAudit } = require('../services/auditService');
const { finalizeUploadedImages, safeDeleteFiles } = require('../services/uploadService');

/**
 * POST /api/damage-reports
 * Operator (owner of booking's equipment) or admin submits a damage report with images.
 */
const createDamageReport = asyncHandler(async (req, res) => {
  let uploadedUrls = [];
  try {
    const { bookingId, description, severity = 'minor' } = req.body;
    uploadedUrls = await finalizeUploadedImages(req.files, 'damage-reports');

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      throw new ApiError(404, 'Booking not found.');
    }

    if (
      req.user.role !== 'admin' &&
      booking.operatorId.toString() !== req.user._id.toString()
    ) {
      throw new ApiError(403, 'You are not authorized to file a damage report for this booking.');
    }

    if (!['rented', 'active', 'returned', 'inspected', 'completed'].includes(booking.status)) {
      throw new ApiError(
        409,
        'Damage reports can only be filed for rented, returned, or completed bookings.'
      );
    }

    const report = await DamageReport.create({
      bookingId: booking._id,
      equipmentId: booking.equipmentId,
      operatorId: booking.operatorId,
      description: description.trim(),
      severity,
      images: uploadedUrls,
      status: 'open',
    });

    // Lock damaged equipment to maintenance until cleared by an administrator
    await Equipment.findByIdAndUpdate(booking.equipmentId, {
      $set: {
        status: 'maintenance',
        condition: 'maintenance',
        damageLockReason: description.trim(),
      },
    });

    await recordAudit({
      userId: req.user._id,
      action: 'DAMAGE_REPORT_CREATED',
      entityType: 'DamageReport',
      entityId: report._id,
      description: `Damage report (${severity}) created for booking ${booking._id}.`,
    });

    return sendSuccess(res, 201, 'Damage report submitted successfully.', {
      damageReport: report,
    });
  } catch (err) {
    await safeDeleteFiles(req.files);
    await safeDeleteFiles(uploadedUrls);
    throw err;
  }
});

/**
 * GET /api/damage-reports
 * Operators see their own damage reports; admins see all damage reports.
 */
const listDamageReports = asyncHandler(async (req, res) => {
  const { status, page = 1, limit = 20 } = req.query;
  const filter = {};

  if (req.user.role === 'operator') {
    filter.operatorId = req.user._id;
  }
  if (status && ['open', 'under_review', 'resolved'].includes(status)) {
    filter.status = status;
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [damageReports, totalItems] = await Promise.all([
    DamageReport.find(filter)
      .populate('equipmentId', 'name category')
      .populate('bookingId', 'startDate endDate status customerId')
      .populate('operatorId', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    DamageReport.countDocuments(filter),
  ]);

  return sendSuccess(res, 200, 'Damage reports fetched successfully.', {
    damageReports,
    pagination: {
      page: pageNum,
      limit: limitNum,
      totalItems,
      totalPages: Math.ceil(totalItems / limitNum) || 1,
    },
  });
});

/**
 * GET /api/damage-reports/:id
 * View a specific damage report (operator owner or admin).
 */
const getDamageReportById = asyncHandler(async (req, res) => {
  const report = await DamageReport.findById(req.params.id)
    .populate('equipmentId', 'name category condition')
    .populate('bookingId', 'startDate endDate status totalAmount customerId')
    .populate('operatorId', 'name email phone')
    .lean();

  if (!report) {
    throw new ApiError(404, 'Damage report not found.');
  }

  if (
    req.user.role !== 'admin' &&
    report.operatorId?._id?.toString() !== req.user._id.toString()
  ) {
    throw new ApiError(403, 'You are not authorized to view this damage report.');
  }

  return sendSuccess(res, 200, 'Damage report fetched successfully.', {
    damageReport: report,
  });
});

/**
 * PATCH /api/damage-reports/:id
 * Update damage report status or resolution notes (operator owner or admin).
 */
const updateDamageReport = asyncHandler(async (req, res) => {
  const report = await DamageReport.findById(req.params.id);
  if (!report) {
    throw new ApiError(404, 'Damage report not found.');
  }

  if (
    req.user.role !== 'admin' &&
    report.operatorId.toString() !== req.user._id.toString()
  ) {
    throw new ApiError(403, 'You are not authorized to update this damage report.');
  }

  const { status, resolutionNotes } = req.body;
  if (status !== undefined) report.status = status;
  if (resolutionNotes !== undefined) report.resolutionNotes = resolutionNotes.trim();

  await report.save();

  await recordAudit({
    userId: req.user._id,
    action: 'DAMAGE_REPORT_UPDATED',
    entityType: 'DamageReport',
    entityId: report._id,
    description: `Damage report ${report._id} updated to status '${report.status}'.`,
  });

  return sendSuccess(res, 200, 'Damage report updated successfully.', {
    damageReport: report,
  });
});

module.exports = {
  createDamageReport,
  listDamageReports,
  getDamageReportById,
  updateDamageReport,
};
