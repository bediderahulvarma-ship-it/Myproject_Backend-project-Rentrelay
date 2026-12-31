const mongoose = require('mongoose');

const BOOKING_STATUSES = [
  'pending',
  'approved',
  'rented',
  'active',
  'returned',
  'inspected',
  'completed',
  'rejected',
  'cancelled',
  'expired',
];

function createQrTokenSubschema(defaultPurpose) {
  return {
    purpose: {
      type: String,
      enum: ['pickup', 'return'],
      default: defaultPurpose,
    },
    tokenHash: {
      type: String,
      select: false,
      default: null,
    },
    encryptedToken: {
      type: String,
      select: false,
      default: null,
    },
    issuedAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['none', 'active', 'consumed', 'revoked'],
      default: 'none',
    },
    consumedAt: {
      type: Date,
      default: null,
    },
    consumedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  };
}

const bookingSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Customer ID is required'],
    },
    equipmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Equipment',
      required: [true, 'Equipment ID is required'],
    },
    operatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Operator ID is required'],
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
      validate: {
        validator: function (value) {
          return !this.startDate || value > this.startDate;
        },
        message: 'End date must be after start date',
      },
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [1, 'Quantity must be at least 1'],
      validate: {
        validator: Number.isInteger,
        message: 'Quantity must be a positive integer',
      },
    },
    pricePerDaySnapshot: {
      type: Number,
      required: [true, 'Price snapshot is required'],
      min: [0, 'Price snapshot cannot be negative'],
    },
    lateFeeRateSnapshot: {
      type: Number,
      min: [0, 'Late fee rate cannot be negative'],
      default: 0,
    },
    accessories: {
      type: [
        {
          accessoryId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Accessory',
            required: true,
          },
          name: {
            type: String,
            required: true,
            trim: true,
          },
          pricePerDaySnapshot: {
            type: Number,
            required: true,
            min: 0,
          },
        },
      ],
      default: [],
    },
    totalAmount: {
      type: Number,
      required: [true, 'Total amount is required'],
      min: [0, 'Total amount cannot be negative'],
    },
    pricingBreakdown: {
      plannedDays: { type: Number, default: 1 },
      baseRentalAmount: { type: Number, default: 0 },
      accessoriesAmount: { type: Number, default: 0 },
      lateDays: { type: Number, default: 0 },
      lateFeePerDay: { type: Number, default: 0 },
      lateFeeAmount: { type: Number, default: 0 },
      damageFeeAmount: { type: Number, default: 0 },
      finalTotalAmount: { type: Number, default: 0 },
    },
    receipt: {
      receiptNumber: { type: String, default: null },
      issuedAt: { type: Date, default: null },
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
      default: '',
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: [500, 'Rejection reason cannot exceed 500 characters'],
      default: '',
    },
    cancellationReason: {
      type: String,
      trim: true,
      maxlength: [500, 'Cancellation reason cannot exceed 500 characters'],
      default: '',
    },
    status: {
      type: String,
      enum: {
        values: BOOKING_STATUSES,
        message: 'Invalid booking status',
      },
      default: 'pending',
    },
    approvedAt: { type: Date, default: null },
    rentedAt: { type: Date, default: null },
    returnedAt: { type: Date, default: null },
    inspectedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    expiredAt: { type: Date, default: null },
    handoverQr: createQrTokenSubschema('pickup'),
    returnQr: createQrTokenSubschema('return'),
  },
  {
    timestamps: true,
    collection: 'bookings',
  }
);

bookingSchema.index({ equipmentId: 1, status: 1, startDate: 1, endDate: 1 });
bookingSchema.index({ customerId: 1, status: 1, createdAt: -1 });
bookingSchema.index({ operatorId: 1, status: 1, createdAt: -1 });
bookingSchema.index({ 'handoverQr.tokenHash': 1 });
bookingSchema.index({ 'returnQr.tokenHash': 1 });
bookingSchema.index({ status: 1, endDate: 1 });

bookingSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    if (ret.handoverQr) {
      delete ret.handoverQr.tokenHash;
      delete ret.handoverQr.encryptedToken;
    }
    if (ret.returnQr) {
      delete ret.returnQr.tokenHash;
      delete ret.returnQr.encryptedToken;
    }
    return ret;
  },
});

const Booking = mongoose.model('Booking', bookingSchema);
Booking.BOOKING_STATUSES = BOOKING_STATUSES;

module.exports = Booking;
