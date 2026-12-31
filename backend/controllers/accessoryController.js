const mongoose = require('mongoose');
const Accessory = require('../models/Accessory');
const Equipment = require('../models/Equipment');
const Booking = require('../models/Booking');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { recordAudit } = require('../services/auditService');

/**
 * GET /api/accessories
 * List camera accessories/lenses, optionally filtered by compatible equipmentId.
 */
const listAccessories = asyncHandler(async (req, res) => {
  const { equipmentId, status, brand, type } = req.query;
  const filter = {};

  if (status && Accessory.ACCESSORY_STATUSES.includes(status)) {
    filter.status = status;
  } else if (!req.user || req.user.role !== 'admin') {
    filter.status = 'available';
  }

  if (type && Accessory.ACCESSORY_TYPES.includes(type)) {
    filter.type = type;
  }

  let targetEquipment = null;
  if (equipmentId) {
    if (!mongoose.Types.ObjectId.isValid(equipmentId)) {
      throw new ApiError(400, 'Invalid equipmentId query parameter.');
    }
    targetEquipment = await Equipment.findById(equipmentId).lean();
    if (!targetEquipment) {
      throw new ApiError(404, 'Equipment not found.');
    }
    if (targetEquipment.category !== 'Cameras') {
      return sendSuccess(res, 200, 'Accessories fetched successfully.', {
        accessories: [],
      });
    }
  }

  let accessories = await Accessory.find(filter)
    .sort({ pricePerDay: 1, name: 1 })
    .lean();

  if (brand && typeof brand === 'string' && brand.trim()) {
    const targetBrand = brand.trim().toLowerCase();
    accessories = accessories.filter((item) => {
      const ownBrand = (item.brand || '').trim().toLowerCase() === targetBrand;
      const compatBrand = (item.compatibleBrands || []).some((b) => {
        const normalized = String(b).trim().toLowerCase();
        return normalized === targetBrand || normalized === 'universal';
      });
      return ownBrand || compatBrand;
    });
  }

  if (targetEquipment) {
    accessories = accessories.filter((item) => Accessory.isCompatibleWith(item, targetEquipment));
  }

  return sendSuccess(res, 200, 'Accessories fetched successfully.', {
    accessories,
  });
});

/**
 * POST /api/accessories
 * Admin creates a camera lens or accessory add-on.
 */
const createAccessory = asyncHandler(async (req, res) => {
  const {
    name,
    type = 'Lens',
    brand = '',
    model = '',
    description,
    pricePerDay,
    compatibleBrands = [],
    compatibleModels = [],
    compatibilityLabel = '',
    imageUrl = '',
    status = 'available',
  } = req.body;

  const accessory = await Accessory.create({
    name: name.trim(),
    type,
    brand: brand ? brand.trim() : '',
    model: model ? model.trim() : '',
    description: description.trim(),
    pricePerDay: Number(pricePerDay),
    compatibleBrands: compatibleBrands.map((b) => String(b).trim()).filter(Boolean),
    compatibleModels: compatibleModels.map((m) => String(m).trim()).filter(Boolean),
    compatibilityLabel: compatibilityLabel ? compatibilityLabel.trim() : '',
    images: imageUrl && imageUrl.trim() ? [imageUrl.trim()] : [],
    status,
    operatorId: req.user._id,
  });

  await recordAudit({
    userId: req.user._id,
    action: 'ACCESSORY_CREATED',
    entityType: 'Accessory',
    entityId: accessory._id,
    description: `Accessory '${accessory.name}' created by ${req.user.email}.`,
  });

  return sendSuccess(res, 201, 'Accessory created successfully.', {
    accessory,
  });
});

/**
 * PUT /api/accessories/:id
 * Admin updates an existing camera accessory.
 */
const updateAccessory = asyncHandler(async (req, res) => {
  const accessory = await Accessory.findById(req.params.id);
  if (!accessory) {
    throw new ApiError(404, 'Accessory not found.');
  }

  const allowedFields = [
    'name',
    'type',
    'brand',
    'model',
    'description',
    'pricePerDay',
    'compatibleBrands',
    'compatibleModels',
    'compatibilityLabel',
    'status',
  ];

  allowedFields.forEach((field) => {
    if (req.body[field] === undefined) return;
    if (field === 'pricePerDay') {
      accessory.pricePerDay = Number(req.body.pricePerDay);
    } else if (field === 'compatibleBrands' || field === 'compatibleModels') {
      accessory[field] = req.body[field].map((v) => String(v).trim()).filter(Boolean);
    } else if (typeof req.body[field] === 'string') {
      accessory[field] = req.body[field].trim();
    } else {
      accessory[field] = req.body[field];
    }
  });

  if (req.body.imageUrl !== undefined) {
    accessory.images = req.body.imageUrl.trim() ? [req.body.imageUrl.trim()] : [];
  }

  await accessory.save();

  await recordAudit({
    userId: req.user._id,
    action: 'ACCESSORY_UPDATED',
    entityType: 'Accessory',
    entityId: accessory._id,
    description: `Accessory '${accessory.name}' updated by ${req.user.email}.`,
  });

  return sendSuccess(res, 200, 'Accessory updated successfully.', {
    accessory,
  });
});

/**
 * DELETE /api/accessories/:id
 * Admin deletes an accessory if no active bookings reference it.
 */
const deleteAccessory = asyncHandler(async (req, res) => {
  const accessory = await Accessory.findById(req.params.id);
  if (!accessory) {
    throw new ApiError(404, 'Accessory not found.');
  }

  const activeBookingExists = await Booking.exists({
    'accessories.accessoryId': accessory._id,
    status: { $in: ['pending', 'approved', 'picked_up'] },
  });

  if (activeBookingExists) {
    throw new ApiError(
      409,
      'Cannot delete accessory because it is attached to active or pending bookings.'
    );
  }

  await accessory.deleteOne();

  await recordAudit({
    userId: req.user._id,
    action: 'ACCESSORY_DELETED',
    entityType: 'Accessory',
    entityId: accessory._id,
    description: `Accessory '${accessory.name}' deleted by ${req.user.email}.`,
  });

  return sendSuccess(res, 200, 'Accessory deleted successfully.');
});

module.exports = {
  listAccessories,
  createAccessory,
  updateAccessory,
  deleteAccessory,
};
