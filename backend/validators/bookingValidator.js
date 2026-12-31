const mongoose = require('mongoose');

function parseDateStartOfDay(dateStr) {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date;
}

function validateCreateBooking(body) {
  const errors = [];
  const { equipmentId, startDate, endDate, quantity, notes, accessoryIds } = body;

  if (!equipmentId || !mongoose.Types.ObjectId.isValid(equipmentId)) {
    errors.push({ field: 'equipmentId', message: 'Valid equipmentId is required.' });
  }

  const parsedStart = parseDateStartOfDay(startDate);
  const parsedEnd = parseDateStartOfDay(endDate);

  if (!parsedStart) {
    errors.push({ field: 'startDate', message: 'Valid startDate is required.' });
  }
  if (!parsedEnd) {
    errors.push({ field: 'endDate', message: 'Valid endDate is required.' });
  }

  if (parsedStart) {
    const todayUtc = new Date();
    todayUtc.setUTCHours(0, 0, 0, 0);
    const startUtc = new Date(parsedStart);
    startUtc.setUTCHours(0, 0, 0, 0);
    if (startUtc < todayUtc) {
      errors.push({ field: 'startDate', message: 'Start date cannot be in the past.' });
    }
  }

  if (parsedStart && parsedEnd && parsedEnd <= parsedStart) {
    errors.push({ field: 'endDate', message: 'End date must be after start date.' });
  }

  const qty = quantity === undefined ? 1 : Number(quantity);
  if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
    errors.push({ field: 'quantity', message: 'Quantity must be an integer between 1 and 50.' });
  }

  if (accessoryIds !== undefined) {
    if (!Array.isArray(accessoryIds)) {
      errors.push({ field: 'accessoryIds', message: 'accessoryIds must be an array.' });
    } else if (accessoryIds.length > 10) {
      errors.push({
        field: 'accessoryIds',
        message: 'You can select up to 10 accessories per booking.',
      });
    } else {
      const hasInvalid = accessoryIds.some(
        (id) => typeof id !== 'string' || !mongoose.Types.ObjectId.isValid(id)
      );
      if (hasInvalid) {
        errors.push({
          field: 'accessoryIds',
          message: 'Every accessoryId must be a valid MongoDB ObjectId.',
        });
      }
    }
  }

  if (notes !== undefined && typeof notes !== 'string') {
    errors.push({ field: 'notes', message: 'Notes must be a string.' });
  }

  return errors;
}

module.exports = {
  validateCreateBooking,
};
