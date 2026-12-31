const mongoose = require('mongoose');

const damageReportSchema = new mongoose.Schema(
  {
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: [true, 'Booking ID is required'],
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
    description: {
      type: String,
      required: [true, 'Damage description is required'],
      trim: true,
      minlength: [5, 'Description must be at least 5 characters'],
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    severity: {
      type: String,
      enum: {
        values: ['minor', 'moderate', 'severe'],
        message: 'Severity must be minor, moderate, or severe',
      },
      default: 'minor',
    },
    images: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: {
        values: ['open', 'under_review', 'resolved'],
        message: 'Status must be open, under_review, or resolved',
      },
      default: 'open',
    },
    resolutionNotes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Resolution notes cannot exceed 1000 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
    collection: 'damagereports',
  }
);

damageReportSchema.index({ operatorId: 1, status: 1, createdAt: -1 });
damageReportSchema.index({ equipmentId: 1, createdAt: -1 });
damageReportSchema.index({ bookingId: 1 });

damageReportSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('DamageReport', damageReportSchema);
