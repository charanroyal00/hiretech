import dotenv from 'dotenv';

dotenv.config();

const rawClientUrls = process.env.CLIENT_URL || 'http://localhost:5173';
const allowedOrigins = rawClientUrls
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

/**
 * Centralized environment configuration loaded from .env.
 * Never hardcode database credentials, JWT secrets, or admin passwords here.
 */
const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  clientUrl: allowedOrigins[0] || 'http://localhost:5173',
  allowedOrigins,
  mongoUri: process.env.MONGO_URI?.trim() || '',
  jwtSecret: process.env.JWT_SECRET?.trim() || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || '7d',
  adminName: process.env.ADMIN_NAME?.trim() || 'Placement Administrator',
  adminEmail: process.env.ADMIN_EMAIL?.trim().toLowerCase() || '',
  adminPassword: process.env.ADMIN_PASSWORD || '',
};

export default env;
