const mongoose = require('mongoose');

const ACCESSORY_TYPES = [
  'Lens',
  'Tripod & Stabilization',
  'Audio',
  'Lighting',
  'Memory & Power',
];

const ACCESSORY_STATUSES = ['available', 'unavailable', 'maintenance'];

const accessorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Accessory name is required'],
      trim: true,
      minlength: [2, 'Accessory name must be at least 2 characters'],
      maxlength: [140, 'Accessory name cannot exceed 140 characters'],
    },
    type: {
      type: String,
      enum: {
        values: ACCESSORY_TYPES,
        message: 'Invalid accessory type',
      },
      default: 'Lens',
    },
    brand: {
      type: String,
      trim: true,
      maxlength: [80, 'Brand cannot exceed 80 characters'],
      default: '',
    },
    model: {
      type: String,
      trim: true,
      maxlength: [80, 'Model cannot exceed 80 characters'],
      default: '',
    },
    description: {
      type: String,
      required: [true, 'Accessory description is required'],
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    pricePerDay: {
      type: Number,
      required: [true, 'Daily rental price is required'],
      min: [0, 'Daily rental price cannot be negative'],
    },
    compatibleBrands: {
      type: [String],
      default: [],
    },
    compatibleModels: {
      type: [String],
      default: [],
    },
    compatibilityLabel: {
      type: String,
      trim: true,
      maxlength: [200, 'Compatibility label cannot exceed 200 characters'],
      default: '',
    },
    images: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: {
        values: ACCESSORY_STATUSES,
        message: 'Invalid accessory status',
      },
      default: 'available',
    },
    operatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner reference is required'],
    },
  },
  {
    timestamps: true,
  }
);

/**
 * Determine whether an accessory is compatible with a given camera equipment document.
 */
function isCompatibleWith(accessory, equipment) {
  if (!accessory || !equipment || equipment.category !== 'Cameras') {
    return false;
  }

  const brands = (accessory.compatibleBrands || []).map((b) => String(b).trim().toLowerCase());
  const models = (accessory.compatibleModels || []).map((m) => String(m).trim().toLowerCase());

  if (brands.includes('universal')) {
    return true;
  }

  const eqBrand = String(equipment.brand || '').trim().toLowerCase();
  const eqModel = String(equipment.model || '').trim().toLowerCase();
  const eqName = String(equipment.name || '').trim().toLowerCase();

  if (models.length > 0) {
    return models.some((m) => m && (m === eqModel || m === eqName));
  }

  if (brands.length > 0) {
    return Boolean(eqBrand && brands.includes(eqBrand));
  }

  return false;
}

accessorySchema.statics.ACCESSORY_TYPES = ACCESSORY_TYPES;
accessorySchema.statics.ACCESSORY_STATUSES = ACCESSORY_STATUSES;
accessorySchema.statics.isCompatibleWith = isCompatibleWith;

const Accessory = mongoose.model('Accessory', accessorySchema);

module.exports = Accessory;
