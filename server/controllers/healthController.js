import env from '../config/env.js';
import { getDatabaseStatus } from '../config/db.js';

/**
 * GET /api/health
 * Returns live server runtime and MongoDB connection readiness.
 * Redacts internal database host/name details in production mode.
 */
export function getHealthStatus(req, res) {
  const rawDb = getDatabaseStatus();
  const database =
    env.nodeEnv === 'production'
      ? {
          configured: rawDb.configured,
          state: rawDb.state,
          readyState: rawDb.readyState,
        }
      : rawDb;

  res.status(200).json({
    success: true,
    service: 'HireTrack API',
    status: 'ok',
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database,
  });
}
