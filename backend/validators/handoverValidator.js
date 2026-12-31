const mongoose = require('mongoose');
const { parseQrCredentials } = require('../services/handoverQrService');

function validateOptionalChecklistField(value, fieldName, errors) {
  if (value === undefined) return;
  if (Array.isArray(value)) return;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return;
    } catch (_err) {
      // Fall through to validation error
    }
  }
  errors.push({ field: fieldName, message: `${fieldName} must be an array.` });
}

function validatePickupHandover(body) {
  const errors = [];
  const { bookingId, pickupCondition, pickupNotes } = body;

  if (!bookingId || !mongoose.Types.ObjectId.isValid(bookingId)) {
    errors.push({ field: 'bookingId', message: 'Valid bookingId is required.' });
  }

  if (!pickupCondition || typeof pickupCondition !== 'string' || pickupCondition.trim().length < 3) {
    errors.push({
      field: 'pickupCondition',
      message: 'Pickup condition description (at least 3 characters) is required.',
    });
  }

  if (pickupNotes !== undefined && typeof pickupNotes !== 'string') {
    errors.push({ field: 'pickupNotes', message: 'Pickup notes must be a string.' });
  }

  return errors;
}

function validateReturnHandover(body) {
  const errors = [];
  const { returnCondition, returnNotes } = body;

  if (!returnCondition || typeof returnCondition !== 'string' || returnCondition.trim().length < 3) {
    errors.push({
      field: 'returnCondition',
      message: 'Return condition description (at least 3 characters) is required.',
    });
  }

  if (returnNotes !== undefined && typeof returnNotes !== 'string') {
    errors.push({ field: 'returnNotes', message: 'Return notes must be a string.' });
  }

  return errors;
}

function validateQrVerifyHandover(body) {
  const errors = [];
  const parsed = parseQrCredentials(body || {});
  if (!parsed.valid) {
    errors.push({ field: 'qrPayload', message: parsed.message });
  }
  return errors;
}

function validateQrScanHandover(body) {
  const errors = validateQrVerifyHandover(body);
  const { pickupCondition, pickupNotes, checklist, accessoriesChecklist } = body || {};

  if (
    pickupCondition !== undefined &&
    (typeof pickupCondition !== 'string' || pickupCondition.trim().length < 3)
  ) {
    errors.push({
      field: 'pickupCondition',
      message: 'Pickup condition must be at least 3 characters when provided.',
    });
  }

  if (pickupNotes !== undefined && typeof pickupNotes !== 'string') {
    errors.push({ field: 'pickupNotes', message: 'Pickup notes must be a string.' });
  }

  validateOptionalChecklistField(checklist, 'checklist', errors);
  validateOptionalChecklistField(accessoriesChecklist, 'accessoriesChecklist', errors);

  return errors;
}

function validateQrReturnScanHandover(body) {
  const errors = validateQrVerifyHandover(body);
  const {
    returnCondition,
    returnNotes,
    checklist,
    accessoriesChecklist,
    damageSeverity,
    damageFeeAmount,
  } = body || {};

  if (
    returnCondition !== undefined &&
    (typeof returnCondition !== 'string' || returnCondition.trim().length < 3)
  ) {
    errors.push({
      field: 'returnCondition',
      message: 'Return condition must be at least 3 characters when provided.',
    });
  }

  if (returnNotes !== undefined && typeof returnNotes !== 'string') {
    errors.push({ field: 'returnNotes', message: 'Return notes must be a string.' });
  }

  if (
    damageSeverity !== undefined &&
    damageSeverity !== '' &&
    !['minor', 'moderate', 'severe'].includes(damageSeverity)
  ) {
    errors.push({
      field: 'damageSeverity',
      message: 'damageSeverity must be minor, moderate, or severe.',
    });
  }

  if (damageFeeAmount !== undefined && damageFeeAmount !== '') {
    const parsedFee = Number(damageFeeAmount);
    if (Number.isNaN(parsedFee) || parsedFee < 0) {
      errors.push({
        field: 'damageFeeAmount',
        message: 'damageFeeAmount must be 0 or greater.',
      });
    }
  }

  validateOptionalChecklistField(checklist, 'checklist', errors);
  validateOptionalChecklistField(accessoriesChecklist, 'accessoriesChecklist', errors);

  return errors;
}

module.exports = {
  validatePickupHandover,
  validateReturnHandover,
  validateQrVerifyHandover,
  validateQrScanHandover,
  validateQrReturnScanHandover,
};
