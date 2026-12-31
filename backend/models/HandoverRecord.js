const mongoose = require('mongoose');

const handoverRecordSchema = new mongoose.Schema(
  {
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: [true, 'Booking ID is required'],
      unique: true,
    },
    operatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Operator ID is required'],
    },
    pickupCondition: {
      type: String,
      required: [true, 'Pickup condition is required'],
      trim: true,
      maxlength: [1000, 'Pickup condition cannot exceed 1000 characters'],
    },
    returnCondition: {
      type: String,
      trim: true,
      maxlength: [1000, 'Return condition cannot exceed 1000 characters'],
      default: '',
    },
    pickupNotes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Pickup notes cannot exceed 1000 characters'],
      default: '',
    },
    returnNotes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Return notes cannot exceed 1000 characters'],
      default: '',
    },
    pickupImages: {
      type: [String],
      default: [],
    },
    returnImages: {
      type: [String],
      default: [],
    },
    pickupDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    returnDate: {
      type: Date,
      default: null,
    },
    handoverMethod: {
      type: String,
      enum: ['manual', 'qr'],
      default: 'manual',
    },
    returnMethod: {
      type: String,
      enum: ['manual', 'qr', null],
      default: null,
    },
    checklist: {
      type: [String],
      default: [],
    },
    returnChecklist: {
      type: [String],
      default: [],
    },
    accessoriesChecklist: {
      type: [
        {
          accessoryId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Accessory',
          },
          name: {
            type: String,
            trim: true,
            default: '',
          },
          verified: {
            type: Boolean,
            default: true,
          },
        },
      ],
      default: [],
    },
    returnAccessoriesChecklist: {
      type: [
        {
          accessoryId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Accessory',
          },
          name: {
            type: String,
            trim: true,
            default: '',
          },
          verified: {
            type: Boolean,
            default: true,
          },
        },
      ],
      default: [],
    },
    damageReported: {
      type: Boolean,
      default: false,
    },
    damageSummary: {
      type: String,
      trim: true,
      maxlength: [1000, 'Damage summary cannot exceed 1000 characters'],
      default: '',
    },
    verifiedByAdminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    returnVerifiedByAdminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'handoverrecords',
  }
);

handoverRecordSchema.index({ operatorId: 1, createdAt: -1 });

handoverRecordSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('HandoverRecord', handoverRecordSchema);
