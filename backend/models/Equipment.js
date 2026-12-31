const mongoose = require('mongoose');

const EQUIPMENT_CATEGORIES = ['Cameras', 'Cars', 'Bikes'];

const equipmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Equipment name is required'],
      trim: true,
      minlength: [2, 'Equipment name must be at least 2 characters'],
      maxlength: [120, 'Equipment name cannot exceed 120 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      enum: {
        values: EQUIPMENT_CATEGORIES,
        message: 'Category must be one of the supported equipment categories',
      },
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
      required: [true, 'Description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    pricePerDay: {
      type: Number,
      required: [true, 'Daily rental price is required'],
      min: [1, 'Price per day must be at least 1'],
    },
    lateFeePerDay: {
      type: Number,
      min: [0, 'Late fee per day cannot be negative'],
      default: null,
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [0, 'Quantity cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'Quantity must be an integer',
      },
    },
    condition: {
      type: String,
      enum: {
        values: ['new', 'excellent', 'good', 'fair', 'maintenance'],
        message: 'Invalid equipment condition',
      },
      default: 'good',
    },
    images: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: {
        values: ['available', 'unavailable', 'maintenance'],
        message: 'Status must be available, unavailable, or maintenance',
      },
      default: 'available',
    },
    damageLockReason: {
      type: String,
      trim: true,
      maxlength: [500, 'Damage lock reason cannot exceed 500 characters'],
      default: '',
    },
    lastClearedAt: {
      type: Date,
      default: null,
    },
    lastClearedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    location: {
      type: String,
      trim: true,
      maxlength: [120, 'Location cannot exceed 120 characters'],
      default: 'Local Rental Hub',
    },
    operatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Operator ID is required'],
    },
    bookingLockSeq: {
      type: Number,
      default: 0,
      select: false,
    },
  },
  {
    timestamps: true,
    collection: 'equipment',
  }
);

equipmentSchema.index({ operatorId: 1, status: 1 });
equipmentSchema.index({ category: 1, status: 1, pricePerDay: 1 });
equipmentSchema.index({ name: 'text', description: 'text', category: 'text' });

equipmentSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    delete ret.bookingLockSeq;
    return ret;
  },
});

const Equipment = mongoose.model('Equipment', equipmentSchema);
Equipment.EQUIPMENT_CATEGORIES = EQUIPMENT_CATEGORIES;

module.exports = Equipment;
