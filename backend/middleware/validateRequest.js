const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');

/**
 * Middleware: Check that a route ID (like /api/equipment/:id) is a valid MongoDB ObjectId.
 * Returns 400 Bad Request if the ID format is invalid.
 */
function validateObjectId(paramName = 'id') {
  return (req, _res, next) => {
    const idValue = req.params[paramName];

    if (!idValue || !mongoose.Types.ObjectId.isValid(idValue)) {
      return next(new ApiError(400, `Invalid identifier for parameter '${paramName}'.`));
    }

    return next();
  };
}

/**
 * Middleware: Run a plain validator function on req.body before the controller runs.
 * If the validator returns any errors, stop here and return 422 Validation failed.
 */
function validateRequest(validatorFn) {
  return (req, _res, next) => {
    const isValidJsonObject =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body);

    if (!isValidJsonObject) {
      return next(new ApiError(400, 'Request body must be a valid JSON object.'));
    }

    const errors = validatorFn(req.body, req);
    if (Array.isArray(errors) && errors.length > 0) {
      return next(new ApiError(422, 'Validation failed.', errors));
    }

    return next();
  };
}

module.exports = {
  validateObjectId,
  validateRequest,
};
