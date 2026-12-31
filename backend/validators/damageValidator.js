const mongoose = require('mongoose');

function validateCreateDamageReport(body) {
  const errors = [];
  const { bookingId, description, severity } = body;

  if (!bookingId || !mongoose.Types.ObjectId.isValid(bookingId)) {
    errors.push({ field: 'bookingId', message: 'Valid bookingId is required.' });
  }

  if (!description || typeof description !== 'string' || description.trim().length < 5) {
    errors.push({
      field: 'description',
      message: 'Damage description (at least 5 characters) is required.',
    });
  }

  if (severity !== undefined && !['minor', 'moderate', 'severe'].includes(severity)) {
    errors.push({ field: 'severity', message: 'Severity must be minor, moderate, or severe.' });
  }

  return errors;
}

function validateUpdateDamageReport(body) {
  const errors = [];
  const { status, resolutionNotes } = body;

  if (status !== undefined && !['open', 'under_review', 'resolved'].includes(status)) {
    errors.push({ field: 'status', message: 'Status must be open, under_review, or resolved.' });
  }

  if (resolutionNotes !== undefined && typeof resolutionNotes !== 'string') {
    errors.push({ field: 'resolutionNotes', message: 'Resolution notes must be a string.' });
  }

  return errors;
}

module.exports = {
  validateCreateDamageReport,
  validateUpdateDamageReport,
};
