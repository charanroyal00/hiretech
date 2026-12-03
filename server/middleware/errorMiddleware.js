import env from '../config/env.js';
import ApiError from '../utils/ApiError.js';

/**
 * Handles requests to undefined API routes.
 */
export function notFoundHandler(req, res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Normalizes body-parser, Mongoose validation, cast, and duplicate key errors into ApiError instances.
 */
function normalizeError(err) {
  if (err.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400)) {
    return new ApiError(400, 'Malformed JSON payload in request body.');
  }

  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((item) => item.message);
    return new ApiError(400, details[0] || 'Validation failed', details);
  }

  if (err.code === 11000) {
    const duplicateFields = Object.keys(err.keyPattern || err.keyValue || {});
    const field = duplicateFields[0] || 'field';
    return new ApiError(409, `A record with this ${field} already exists.`);
  }

  if (err.name === 'CastError') {
    return new ApiError(400, `Invalid value provided for ${err.path}.`);
  }

  return err;
}

/**
 * Global Express error-handling middleware.
 * Formats operational and unexpected errors into a consistent JSON structure.
 */
export function errorHandler(err, req, res, next) {
  const normalized = normalizeError(err);
  const statusCode = normalized.statusCode || normalized.status || 500;
  const message =
    statusCode >= 500 && env.nodeEnv === 'production'
      ? 'Internal Server Error'
      : normalized.message || 'Internal Server Error';

  const payload = {
    success: false,
    message,
    ...(normalized.details ? { details: normalized.details } : {}),
    ...(env.nodeEnv === 'development' && { stack: normalized.stack }),
  };

  if (statusCode >= 500) {
    console.error(`[Error] ${req.method} ${req.originalUrl}:`, normalized);
  }

  res.status(statusCode).json(payload);
}
