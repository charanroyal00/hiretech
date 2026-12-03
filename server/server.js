import express from 'express';
import cors from 'cors';
import env from './config/env.js';
import { connectDB } from './config/db.js';
import apiRoutes from './routes/index.js';
import { notFoundHandler, errorHandler } from './middleware/errorMiddleware.js';
import ApiError from './utils/ApiError.js';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Basic security headers for API responses
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// CORS configuration supporting single or comma-separated origins in CLIENT_URL
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new ApiError(403, 'CORS policy: Origin not allowed.'));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// API routes
app.use('/api', apiRoutes);

// Error-handling middleware
app.use(notFoundHandler);
app.use(errorHandler);

async function startServer() {
  await connectDB();

  app.listen(env.port, () => {
    console.log(
      `[Server] HireTrack API running in ${env.nodeEnv} mode on http://localhost:${env.port}`
    );
  });
}

startServer();
