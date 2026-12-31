const mongoose = require('mongoose');
const Equipment = require('../models/Equipment');
const Booking = require('../models/Booking');
const ApiError = require('../utils/ApiError');

// Bookings in these statuses hold inventory units
const RESERVING_STATUSES = ['pending', 'approved', 'rented', 'active'];

// Server-side state machine enforcing: Pending -> Approved -> Rented -> Returned/Inspected -> Completed
const VALID_TRANSITIONS = {
  pending: ['approved', 'rejected', 'cancelled', 'expired'],
  approved: ['rented', 'active', 'cancelled', 'expired'],
  rented: ['returned', 'inspected'],
  active: ['returned', 'inspected'],
  returned: ['inspected', 'completed'],
  inspected: ['completed'],
  rejected: [],
  completed: [],
  cancelled: [],
  expired: [],
};

// Simple per-equipment queue so two simultaneous booking/approval requests run one after another
const activeEquipmentQueues = new Map();

/**
 * Run workFn one at a time for each equipmentId so simultaneous clicks cannot race.
 */
async function withEquipmentLock(equipmentId, workFn) {
  const key = String(equipmentId);
  const previousTask = activeEquipmentQueues.get(key) || Promise.resolve();

  const currentTask = previousTask
    .catch(() => {})
    .then(() => workFn());

  activeEquipmentQueues.set(key, currentTask);

  try {
    return await currentTask;
  } finally {
    if (activeEquipmentQueues.get(key) === currentTask) {
      activeEquipmentQueues.delete(key);
    }
  }
}

/**
 * Run workFn inside a MongoDB transaction on Atlas replica sets.
 * Falls back cleanly on standalone test instances that do not support transactions.
 */
async function withOptionalTransaction(workFn) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await workFn(session, true);
    });
    return result;
  } catch (err) {
    const message = err && err.message ? err.message : '';
    const transactionsNotSupported =
      err?.code === 20 ||
      err?.codeName === 'IllegalOperation' ||
      message.includes('Transaction numbers are only allowed') ||
      message.includes('replica set');

    if (transactionsNotSupported) {
      return workFn(null, false);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

/**
 * Calculate total rental days between startDate and endDate (minimum 1 day).
 */
function calculateRentalDays(startDate, endDate) {
  const oneDayMs = 24 * 60 * 60 * 1000;
  const diffMs = endDate.getTime() - startDate.getTime();
  return Math.max(1, Math.ceil(diffMs / oneDayMs));
}

/**
 * Calculate planned base + accessory breakdown for a new booking.
 */
function buildInitialPricingBreakdown({
  days,
  quantity,
  pricePerDay,
  lateFeePerDayPerUnit,
  accessorySnapshots = [],
}) {
  const baseRentalAmount = Number((days * quantity * pricePerDay).toFixed(2));
  let accessoriesDaily = 0;
  for (const acc of accessorySnapshots) {
    accessoriesDaily += Number(acc.pricePerDaySnapshot || 0);
  }
  const accessoriesAmount = Number((days * accessoriesDaily).toFixed(2));
  const totalAmount = Number((baseRentalAmount + accessoriesAmount).toFixed(2));
  const effectiveLateFeePerDay =
    lateFeePerDayPerUnit !== null && lateFeePerDayPerUnit !== undefined
      ? Number(lateFeePerDayPerUnit) * quantity
      : Math.round(pricePerDay * 1.5 * quantity);

  return {
    totalAmount,
    lateFeeRateSnapshot: effectiveLateFeePerDay,
    pricingBreakdown: {
      plannedDays: days,
      baseRentalAmount,
      accessoriesAmount,
      lateDays: 0,
      lateFeePerDay: effectiveLateFeePerDay,
      lateFeeAmount: 0,
      damageFeeAmount: 0,
      finalTotalAmount: totalAmount,
    },
  };
}

/**
 * Calculate late days, late fee, and final rental total when equipment is returned.
 */
function calculateReturnSettlement(booking, actualReturnDate = new Date(), damageFeeAmount = 0) {
  const oneDayMs = 24 * 60 * 60 * 1000;
  const start = new Date(booking.startDate);
  const end = new Date(booking.endDate);
  const returnTime = new Date(actualReturnDate);

  const plannedDays = booking.pricingBreakdown?.plannedDays || calculateRentalDays(start, end);
  const baseRentalAmount =
    booking.pricingBreakdown?.baseRentalAmount ||
    Number((plannedDays * booking.quantity * booking.pricePerDaySnapshot).toFixed(2));

  let accessoriesDaily = 0;
  for (const acc of booking.accessories || []) {
    accessoriesDaily += Number(acc.pricePerDaySnapshot || 0);
  }
  const accessoriesAmount =
    booking.pricingBreakdown?.accessoriesAmount !== undefined
      ? booking.pricingBreakdown.accessoriesAmount
      : Number((plannedDays * accessoriesDaily).toFixed(2));

  // Late fee applies if returned strictly after the scheduled endDate
  const lateMs = returnTime.getTime() - end.getTime();
  const lateDays = lateMs > 0 ? Math.ceil(lateMs / oneDayMs) : 0;

  const lateFeePerDay =
    booking.lateFeeRateSnapshot ||
    booking.pricingBreakdown?.lateFeePerDay ||
    Math.round(booking.pricePerDaySnapshot * 1.5 * booking.quantity);

  const lateFeeAmount = Number((lateDays * lateFeePerDay).toFixed(2));
  const safeDamageFee = Math.max(0, Number(damageFeeAmount) || 0);
  const finalTotalAmount = Number(
    (baseRentalAmount + accessoriesAmount + lateFeeAmount + safeDamageFee).toFixed(2)
  );

  return {
    pricingBreakdown: {
      plannedDays,
      baseRentalAmount,
      accessoriesAmount,
      lateDays,
      lateFeePerDay,
      lateFeeAmount,
      damageFeeAmount: safeDamageFee,
      finalTotalAmount,
    },
    finalTotalAmount,
  };
}

/**
 * Generate a human-readable digital receipt number (e.g. RR-20261230-AB12CD).
 */
function buildReceiptMetadata(bookingId, issuedAt = new Date()) {
  const ymd = issuedAt.toISOString().slice(0, 10).replace(/-/g, '');
  const shortId = String(bookingId).slice(-6).toUpperCase();
  return {
    receiptNumber: `RR-${ymd}-${shortId}`,
    issuedAt,
  };
}

/**
 * Automatically expire unpicked pending/approved bookings whose endDate has already passed.
 * Also revokes any active pickup QR so expired bookings release stock and cannot be scanned.
 */
async function expireOverdueUnpickedBookings({ equipmentId = null, session = null } = {}) {
  const now = new Date();
  const filter = {
    status: { $in: ['pending', 'approved'] },
    endDate: { $lt: now },
  };
  if (equipmentId) {
    filter.equipmentId = equipmentId;
  }

  await Booking.updateMany(
    filter,
    {
      $set: {
        status: 'expired',
        expiredAt: now,
        'handoverQr.status': 'revoked',
        'handoverQr.revokedAt': now,
        'handoverQr.encryptedToken': null,
      },
    },
    session ? { session } : {}
  );
}

/**
 * Count how many units of an equipment item are already reserved during [startDate, endDate).
 */
async function getReservedQuantity({
  equipmentId,
  startDate,
  endDate,
  excludeBookingId = null,
  statuses = RESERVING_STATUSES,
  session = null,
}) {
  const filter = {
    equipmentId,
    status: { $in: statuses },
    startDate: { $lt: endDate },
    endDate: { $gt: startDate },
  };

  if (excludeBookingId) {
    filter._id = { $ne: excludeBookingId };
  }

  const overlappingBookings = await Booking.find(filter)
    .select('quantity')
    .session(session || null)
    .lean();

  let reservedTotal = 0;
  for (const booking of overlappingBookings) {
    reservedTotal += booking.quantity;
  }
  return reservedTotal;
}

/**
 * Check real-time availability of an equipment item for a date range and quantity.
 */
async function checkEquipmentAvailability({
  equipmentId,
  startDate,
  endDate,
  requestedQuantity = 1,
  excludeBookingId = null,
}) {
  await expireOverdueUnpickedBookings({ equipmentId });

  const equipment = await Equipment.findById(equipmentId).lean();
  if (!equipment) {
    throw new ApiError(404, 'Equipment not found.');
  }

  const wantedUnits = Number(requestedQuantity);

  if (equipment.status !== 'available') {
    return {
      equipment,
      totalQuantity: equipment.quantity,
      reservedQuantity: equipment.quantity,
      availableQuantity: 0,
      requestedQuantity: wantedUnits,
      canBook: false,
      isAvailable: false,
      reason: `Equipment is currently marked as ${equipment.status}.`,
    };
  }

  const reservedQuantity = await getReservedQuantity({
    equipmentId: equipment._id,
    startDate,
    endDate,
    excludeBookingId,
  });

  const availableQuantity = Math.max(0, equipment.quantity - reservedQuantity);
  const canBook = availableQuantity >= wantedUnits && wantedUnits >= 1;

  return {
    equipment,
    totalQuantity: equipment.quantity,
    reservedQuantity,
    availableQuantity,
    requestedQuantity: wantedUnits,
    canBook,
    isAvailable: canBook,
    reason: canBook
      ? null
      : `Only ${availableQuantity} of ${equipment.quantity} unit(s) available for the selected dates.`,
  };
}

/**
 * Build day-by-day calendar availability for an equipment item between startDate and endDate.
 */
async function getEquipmentAvailabilityCalendar({ equipmentId, startDate, endDate }) {
  await expireOverdueUnpickedBookings({ equipmentId });

  const equipment = await Equipment.findById(equipmentId).lean();
  if (!equipment) {
    throw new ApiError(404, 'Equipment not found.');
  }

  const oneDayMs = 24 * 60 * 60 * 1000;
  const startUtc = new Date(startDate);
  startUtc.setUTCHours(0, 0, 0, 0);
  const endUtc = new Date(endDate);
  endUtc.setUTCHours(0, 0, 0, 0);

  const overlappingBookings = await Booking.find({
    equipmentId: equipment._id,
    status: { $in: RESERVING_STATUSES },
    startDate: { $lt: endUtc },
    endDate: { $gt: startUtc },
  })
    .select('startDate endDate quantity status')
    .sort({ startDate: 1 })
    .lean();

  const days = [];
  for (let timeMs = startUtc.getTime(); timeMs < endUtc.getTime(); timeMs += oneDayMs) {
    const dayStart = new Date(timeMs);
    const dayEnd = new Date(timeMs + oneDayMs);

    let reservedForDay = 0;
    for (const booking of overlappingBookings) {
      const overlapsThisDay =
        new Date(booking.startDate) < dayEnd && new Date(booking.endDate) > dayStart;
      if (overlapsThisDay) {
        reservedForDay += booking.quantity;
      }
    }

    const availableForDay =
      equipment.status === 'available'
        ? Math.max(0, equipment.quantity - reservedForDay)
        : 0;

    let dayStatus = 'available';
    if (equipment.status !== 'available' || availableForDay === 0) {
      dayStatus = 'unavailable';
    } else if (reservedForDay > 0) {
      dayStatus = 'partial';
    }

    days.push({
      date: dayStart.toISOString().slice(0, 10),
      reservedQuantity: equipment.status === 'available' ? reservedForDay : equipment.quantity,
      availableQuantity: availableForDay,
      status: dayStatus,
    });
  }

  const reservedRanges = overlappingBookings.map((booking) => ({
    startDate: new Date(booking.startDate).toISOString().slice(0, 10),
    endDate: new Date(booking.endDate).toISOString().slice(0, 10),
    quantity: booking.quantity,
    status: booking.status,
  }));

  return {
    equipment,
    totalQuantity: equipment.quantity,
    equipmentStatus: equipment.status,
    startDate: startUtc.toISOString().slice(0, 10),
    endDate: endUtc.toISOString().slice(0, 10),
    days,
    reservedRanges,
  };
}

/**
 * Verify that changing a booking from currentStatus to targetStatus is allowed.
 */
function assertValidTransition(currentStatus, targetStatus) {
  const allowedNext = VALID_TRANSITIONS[currentStatus] || [];
  if (!allowedNext.includes(targetStatus)) {
    throw new ApiError(
      409,
      `Invalid booking status transition from '${currentStatus}' to '${targetStatus}'.`
    );
  }
}

module.exports = {
  RESERVING_STATUSES,
  VALID_TRANSITIONS,
  withEquipmentLock,
  withOptionalTransaction,
  calculateRentalDays,
  buildInitialPricingBreakdown,
  calculateReturnSettlement,
  buildReceiptMetadata,
  expireOverdueUnpickedBookings,
  getReservedQuantity,
  checkEquipmentAvailability,
  getEquipmentAvailabilityCalendar,
  assertValidTransition,
};
