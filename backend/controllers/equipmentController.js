const mongoose = require('mongoose');
const Equipment = require('../models/Equipment');
const Accessory = require('../models/Accessory');
const Booking = require('../models/Booking');
const DamageReport = require('../models/DamageReport');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { recordAudit } = require('../services/auditService');
const {
  checkEquipmentAvailability,
  getEquipmentAvailabilityCalendar,
} = require('../services/bookingService');
const {
  finalizeUploadedImages,
  safeDeleteFiles,
} = require('../services/uploadService');

/**
 * Escape special regex characters to prevent ReDoS on user search inputs.
 */
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeCategoryQuery(rawCategory) {
  const lower = rawCategory.trim().toLowerCase();
  if (lower === 'camera' || lower === 'cameras') return 'Cameras';
  if (lower === 'car' || lower === 'cars') return 'Cars';
  if (lower === 'bike' || lower === 'bikes') return 'Bikes';
  return rawCategory.trim();
}

/**
 * Helper: Build a MongoDB filter object from query parameters (?search=&category=&brand=&maxPrice=).
 */
function buildEquipmentFilter(query, currentUser) {
  const { search = '', category = '', brand = '', available, minPrice, maxPrice, status, operatorId, mine } = query;
  const filter = {};

  if (typeof search === 'string' && search.trim()) {
    const safePattern = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [
      { name: safePattern },
      { category: safePattern },
      { brand: safePattern },
      { model: safePattern },
      { description: safePattern },
      { location: safePattern },
    ];
  }

  if (typeof category === 'string' && category.trim() && category !== 'all') {
    const normalizedCat = normalizeCategoryQuery(category);
    filter.category = new RegExp(`^${escapeRegex(normalizedCat)}$`, 'i');
  }

  if (typeof brand === 'string' && brand.trim()) {
    filter.brand = new RegExp(escapeRegex(brand.trim()), 'i');
  }

  if (available === 'true') {
    filter.status = 'available';
  } else if (available === 'false') {
    filter.status = { $ne: 'available' };
  } else if (status && ['available', 'unavailable', 'maintenance'].includes(status)) {
    filter.status = status;
  }

  if (operatorId !== undefined) {
    if (typeof operatorId !== 'string' || !mongoose.Types.ObjectId.isValid(operatorId)) {
      throw new ApiError(400, 'Invalid operatorId filter.');
    }
    filter.operatorId = operatorId;
  }

  if (mine === 'true' && currentUser) {
    filter.operatorId = currentUser._id;
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    const priceRange = {};
    if (typeof minPrice === 'string' && minPrice !== '') {
      const min = Number(minPrice);
      if (!Number.isNaN(min) && min >= 0) priceRange.$gte = min;
    }
    if (typeof maxPrice === 'string' && maxPrice !== '') {
      const max = Number(maxPrice);
      if (!Number.isNaN(max) && max >= 0) priceRange.$lte = max;
    }
    if (Object.keys(priceRange).length > 0) {
      filter.pricePerDay = priceRange;
    }
  }

  return filter;
}

/**
 * GET /api/equipment
 * Public search, filtering (category, brand, available, minPrice, maxPrice), sorting, and pagination.
 */
const listEquipment = asyncHandler(async (req, res) => {
  const { sort = 'newest', page = 1, limit = 12 } = req.query;
  const filter = buildEquipmentFilter(req.query, req.user);

  const sortMap = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    price_asc: { pricePerDay: 1 },
    price_desc: { pricePerDay: -1 },
    name_asc: { name: 1 },
  };
  const sortOrder = (typeof sort === 'string' && sortMap[sort]) || sortMap.newest;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));
  const skip = (pageNum - 1) * limitNum;

  const items = await Equipment.find(filter)
    .populate('operatorId', 'name email phone accountStatus')
    .sort(sortOrder)
    .skip(skip)
    .limit(limitNum)
    .lean();

  const totalItems = await Equipment.countDocuments(filter);
  const categories = await Equipment.distinct('category');
  const rawBrands = await Equipment.distinct('brand');
  const brands = rawBrands.filter((b) => typeof b === 'string' && b.trim()).sort();

  return sendSuccess(res, 200, 'Equipment list fetched successfully.', {
    equipment: items,
    categories,
    brands,
    pagination: {
      page: pageNum,
      limit: limitNum,
      totalItems,
      totalPages: Math.ceil(totalItems / limitNum) || 1,
    },
  });
});

/**
 * GET /api/equipment/:id
 * Fetch single equipment details and optional date-range availability check.
 */
const getEquipmentById = asyncHandler(async (req, res) => {
  const equipment = await Equipment.findById(req.params.id)
    .populate('operatorId', 'name email phone accountStatus')
    .lean();

  if (!equipment) {
    throw new ApiError(404, 'Equipment not found.');
  }

  let availability = null;
  const { startDate, endDate } = req.query;
  if (startDate && endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end > start) {
      availability = await checkEquipmentAvailability({
        equipmentId: equipment._id,
        startDate: start,
        endDate: end,
      });
    }
  }

  let compatibleAccessories = [];
  if (equipment.category === 'Cameras') {
    const allAvailableAccessories = await Accessory.find({ status: 'available' })
      .sort({ pricePerDay: 1, name: 1 })
      .lean();
    compatibleAccessories = allAvailableAccessories.filter((acc) =>
      Accessory.isCompatibleWith(acc, equipment)
    );
  }

  return sendSuccess(res, 200, 'Equipment details fetched successfully.', {
    equipment,
    compatibleAccessories,
    availability: availability
      ? {
          totalQuantity: availability.totalQuantity,
          reservedQuantity: availability.reservedQuantity,
          availableQuantity: availability.availableQuantity,
          isAvailable: availability.isAvailable,
          reason: availability.reason || null,
        }
      : null,
  });
});

/**
 * GET /api/equipment/:id/availability
 * Dedicated availability check endpoint for a given date range and optional requested quantity.
 */
const getEquipmentAvailability = asyncHandler(async (req, res) => {
  const { startDate, endDate, quantity, requestedQuantity } = req.query;
  if (!startDate || !endDate) {
    throw new ApiError(400, 'Both startDate and endDate query parameters are required.');
  }

  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    throw new ApiError(400, 'Invalid date range. endDate must be after startDate.');
  }

  const rawQty = requestedQuantity !== undefined ? requestedQuantity : quantity;
  const parsedQty = rawQty === undefined || rawQty === '' ? 1 : Number(rawQty);
  if (!Number.isInteger(parsedQty) || parsedQty < 1 || parsedQty > 50) {
    throw new ApiError(400, 'Requested quantity must be an integer between 1 and 50.');
  }

  const availability = await checkEquipmentAvailability({
    equipmentId: req.params.id,
    startDate: start,
    endDate: end,
    requestedQuantity: parsedQty,
  });

  return sendSuccess(res, 200, 'Availability checked successfully.', {
    equipmentId: req.params.id,
    totalQuantity: availability.totalQuantity,
    reservedQuantity: availability.reservedQuantity,
    availableQuantity: availability.availableQuantity,
    requestedQuantity: availability.requestedQuantity,
    canBook: availability.canBook,
    isAvailable: availability.isAvailable,
    reason: availability.reason || null,
  });
});

/**
 * GET /api/equipment/:id/availability/calendar
 * Returns day-by-day availability status and anonymized reserved date windows.
 */
const getEquipmentCalendar = asyncHandler(async (req, res) => {
  const todayUtc = new Date();
  todayUtc.setUTCHours(0, 0, 0, 0);

  const start = req.query.startDate ? new Date(req.query.startDate) : todayUtc;
  const defaultEnd = new Date(start.getTime() + 42 * 24 * 60 * 60 * 1000);
  const end = req.query.endDate ? new Date(req.query.endDate) : defaultEnd;

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    throw new ApiError(400, 'Invalid calendar date range. endDate must be after startDate.');
  }

  const spanDays = Math.ceil((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
  if (spanDays > 93) {
    throw new ApiError(400, 'Calendar range cannot exceed 93 days per request.');
  }

  const calendar = await getEquipmentAvailabilityCalendar({
    equipmentId: req.params.id,
    startDate: start,
    endDate: end,
  });

  return sendSuccess(res, 200, 'Equipment availability calendar fetched successfully.', {
    equipmentId: req.params.id,
    equipmentStatus: calendar.equipmentStatus,
    totalQuantity: calendar.totalQuantity,
    startDate: calendar.startDate,
    endDate: calendar.endDate,
    days: calendar.days,
    reservedRanges: calendar.reservedRanges,
  });
});

/**
 * POST /api/equipment
 * Approved operators (and admins) can add equipment with optional uploaded images.
 */
const createEquipment = asyncHandler(async (req, res) => {
  let uploadedUrls = [];
  try {
    uploadedUrls = await finalizeUploadedImages(req.files, 'equipment');

    const {
      name,
      category,
      brand = '',
      model = '',
      description,
      pricePerDay,
      lateFeePerDay,
      quantity = 1,
      condition = 'good',
      status = 'available',
      location = 'Local Rental Hub',
      imageUrl = '',
    } = req.body;

    const imageList = [...uploadedUrls];
    if (imageUrl && typeof imageUrl === 'string' && imageUrl.trim()) {
      imageList.push(imageUrl.trim());
    }

    const equipment = await Equipment.create({
      name: name.trim(),
      category: category.trim(),
      brand: brand ? brand.trim() : '',
      model: model ? model.trim() : '',
      description: description.trim(),
      pricePerDay: Number(pricePerDay),
      lateFeePerDay:
        lateFeePerDay !== undefined && lateFeePerDay !== '' ? Number(lateFeePerDay) : null,
      quantity: Number(quantity),
      condition,
      status,
      location: location ? location.trim() : 'Local Rental Hub',
      images: imageList,
      operatorId: req.user._id,
    });

    await recordAudit({
      userId: req.user._id,
      action: 'EQUIPMENT_CREATED',
      entityType: 'Equipment',
      entityId: equipment._id,
      description: `Equipment '${equipment.name}' created with quantity ${equipment.quantity}.`,
    });

    return sendSuccess(res, 201, 'Equipment created successfully.', { equipment });
  } catch (err) {
    await safeDeleteFiles(req.files);
    await safeDeleteFiles(uploadedUrls);
    throw err;
  }
});

/**
 * PUT /api/equipment/:id
 * Owner operator (approved) or admin can update equipment details & append/replace images.
 */
const updateEquipment = asyncHandler(async (req, res) => {
  const equipment = await Equipment.findById(req.params.id);
  if (!equipment) {
    await safeDeleteFiles(req.files);
    throw new ApiError(404, 'Equipment not found.');
  }

  let uploadedUrls = [];
  try {
    uploadedUrls = await finalizeUploadedImages(req.files, 'equipment');

    const {
      name,
      category,
      brand,
      model,
      description,
      pricePerDay,
      lateFeePerDay,
      quantity,
      condition,
      status,
      location,
      imageUrl,
    } = req.body;

    if (name !== undefined) equipment.name = name.trim();
    if (category !== undefined) equipment.category = category.trim();
    if (brand !== undefined) equipment.brand = brand.trim();
    if (model !== undefined) equipment.model = model.trim();
    if (description !== undefined) equipment.description = description.trim();
    if (pricePerDay !== undefined) equipment.pricePerDay = Number(pricePerDay);
    if (lateFeePerDay !== undefined) {
      equipment.lateFeePerDay = lateFeePerDay === '' ? null : Number(lateFeePerDay);
    }
    if (quantity !== undefined) equipment.quantity = Number(quantity);
    if (condition !== undefined) equipment.condition = condition;
    if (status !== undefined) equipment.status = status;
    if (location !== undefined) equipment.location = location.trim();
    if (imageUrl && typeof imageUrl === 'string' && imageUrl.trim()) {
      equipment.images = [...equipment.images, imageUrl.trim()].slice(0, 5);
    }
    if (uploadedUrls.length > 0) {
      equipment.images = [...equipment.images, ...uploadedUrls].slice(0, 5);
    }

    await equipment.save();

    await recordAudit({
      userId: req.user._id,
      action: 'EQUIPMENT_UPDATED',
      entityType: 'Equipment',
      entityId: equipment._id,
      description: `Equipment '${equipment.name}' updated.`,
    });

    return sendSuccess(res, 200, 'Equipment updated successfully.', { equipment });
  } catch (err) {
    await safeDeleteFiles(req.files);
    await safeDeleteFiles(uploadedUrls);
    throw err;
  }
});

/**
 * DELETE /api/equipment/:id
 * Owner operator (approved) or admin can delete equipment if no active/approved/pending bookings exist.
 */
const deleteEquipment = asyncHandler(async (req, res) => {
  const equipment = await Equipment.findById(req.params.id);
  if (!equipment) {
    throw new ApiError(404, 'Equipment not found.');
  }

  const blockingBookings = await Booking.countDocuments({
    equipmentId: equipment._id,
    status: { $in: ['pending', 'approved', 'active', 'returned'] },
  });

  if (blockingBookings > 0) {
    throw new ApiError(
      409,
      'Cannot delete equipment while pending, approved, or active bookings exist.'
    );
  }

  const imagesToDelete = [...(equipment.images || [])];
  await Equipment.deleteOne({ _id: equipment._id });
  await safeDeleteFiles(imagesToDelete);

  await recordAudit({
    userId: req.user._id,
    action: 'EQUIPMENT_DELETED',
    entityType: 'Equipment',
    entityId: equipment._id,
    description: `Equipment '${equipment.name}' deleted.`,
  });

  return sendSuccess(res, 200, 'Equipment deleted successfully.');
});

/**
 * PATCH /api/equipment/:id/clear-damage
 * Admin clears damaged equipment back to 'available' after inspection/repair and resolves open damage reports.
 */
const clearEquipmentDamage = asyncHandler(async (req, res) => {
  const { clearanceNotes = 'Cleared by administrator after inspection.', targetCondition = 'good' } =
    req.body || {};

  const equipment = await Equipment.findById(req.params.id);
  if (!equipment) {
    throw new ApiError(404, 'Equipment not found.');
  }

  const validConditions = ['new', 'excellent', 'good', 'fair'];
  const safeCondition = validConditions.includes(targetCondition) ? targetCondition : 'good';
  const now = new Date();

  await DamageReport.updateMany(
    { equipmentId: equipment._id, status: { $in: ['open', 'under_review'] } },
    {
      $set: {
        status: 'resolved',
        resolutionNotes: String(clearanceNotes).trim(),
      },
    }
  );

  equipment.status = 'available';
  equipment.condition = safeCondition;
  equipment.damageLockReason = '';
  equipment.lastClearedAt = now;
  equipment.lastClearedBy = req.user._id;
  await equipment.save();

  await recordAudit({
    userId: req.user._id,
    action: 'EQUIPMENT_DAMAGE_CLEARED',
    entityType: 'Equipment',
    entityId: equipment._id,
    description: `Admin cleared damage lock on '${equipment.name}' and restored status to 'available'.`,
  });

  return sendSuccess(res, 200, 'Damaged equipment cleared and restored to available.', {
    equipment,
  });
});

module.exports = {
  listEquipment,
  getEquipmentById,
  getEquipmentAvailability,
  getEquipmentCalendar,
  createEquipment,
  updateEquipment,
  deleteEquipment,
  clearEquipmentDamage,
};
