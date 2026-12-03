import mongoose from 'mongoose';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { verifyToken } from '../utils/jwt.js';

/**
 * Verifies the Bearer JWT token, ensures database connectivity,
 * and attaches the authenticated user (without password) to req.user.
 */
export const protect = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Authentication required. Please sign in to continue.');
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    throw new ApiError(401, 'Authentication token is missing.');
  }

  let decoded;
  try {
    decoded = verifyToken(token);
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    if (err.name === 'TokenExpiredError') {
      throw new ApiError(401, 'Your session has expired. Please sign in again.');
    }
    throw new ApiError(401, 'Invalid authentication token.');
  }

  if (mongoose.connection.readyState !== 1) {
    throw new ApiError(
      503,
      'Database connection is unavailable. Configure MONGO_URI in server/.env.'
    );
  }

  const user = await User.findById(decoded.id);
  if (!user) {
    throw new ApiError(401, 'User associated with this token no longer exists.');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Your account has been deactivated. Contact the placement cell.');
  }

  req.user = user;
  next();
});

/**
 * Restricts route access to users whose role matches one of the allowed roles.
 */
export function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(
          403,
          `Access denied. This resource requires one of the following roles: ${allowedRoles.join(', ')}.`
        )
      );
    }

    return next();
  };
}

export const requireStudent = authorizeRoles('student');
export const requireAdmin = authorizeRoles('admin');

