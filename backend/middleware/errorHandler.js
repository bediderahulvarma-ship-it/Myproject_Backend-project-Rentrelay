const multer = require('multer');
const ApiError = require('../utils/ApiError');
const { sendError } = require('../utils/response');

function notFoundHandler(req, res) {
  return sendError(res, 404, `Route not found: ${req.method} ${req.originalUrl}`);
}

function errorHandler(err, _req, res, _next) {
  if (err instanceof ApiError) {
    return sendError(res, err.statusCode, err.message, err.details);
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendError(res, 400, 'Malformed JSON payload in request body.');
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return sendError(res, 400, 'Uploaded file exceeds the 5MB size limit.');
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      return sendError(res, 400, 'Too many files uploaded at once.');
    }
    return sendError(res, 400, `File upload error: ${err.message}`);
  }

  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return sendError(res, 422, 'Validation failed.', errors);
  }

  if (err.name === 'CastError') {
    return sendError(res, 400, `Invalid value for ${err.path}.`);
  }

  if (err.code === 11000) {
    const duplicateField = Object.keys(err.keyPattern || {})[0] || 'field';
    return sendError(
      res,
      409,
      `A record with that ${duplicateField} already exists.`
    );
  }

  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return sendError(res, 401, 'Invalid or expired authentication token.');
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('[UnhandledError]', err.message);
  }

  return sendError(res, 500, 'An unexpected internal server error occurred.');
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
