import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import ApiError from './ApiError.js';

/**
 * Signs a JWT token containing user id and role.
 * Fails explicitly if JWT_SECRET is not configured.
 */
export function signToken(payload) {
  if (!env.jwtSecret) {
    throw new ApiError(500, 'JWT_SECRET is not configured on the server.');
  }

  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn || '7d',
  });
}

/**
 * Verifies a JWT token and returns the decoded payload.
 */
export function verifyToken(token) {
  if (!env.jwtSecret) {
    throw new ApiError(500, 'JWT_SECRET is not configured on the server.');
  }

  return jwt.verify(token, env.jwtSecret);
}

