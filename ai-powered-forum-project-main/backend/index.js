import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { db } from './db/config.js';
import { runStartupMigrations } from './db/migrate.js';
import { mainRouter } from './src/api/routes.js';
import {
  errorHandler,
  notFoundHandler,
} from './src/middleware/error-handler.js';
import {
  securityHeaders,
  createRateLimiter,
} from './src/middleware/security.js';
import { requestLogger } from './src/middleware/request-logger.js';
import { getVectorCacheStats } from './src/api/question/service/vector.service.js';

const app = express();
const port = process.env.PORT || 3777;

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Allowed CORS origins (comma-separated in CORS_ORIGINS, defaults to localhost dev ports)
const allowedOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(',').map(o => o.trim()).filter(Boolean)
  : null;

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || !allowedOrigins || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    exposedHeaders: [
      'X-Request-Id',
      'X-RateLimit-Limit',
      'X-RateLimit-Remaining',
      'X-RateLimit-Reset',
    ],
  })
);

app.use(securityHeaders);
app.use(requestLogger);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Rate limiters
const apiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX) || 300,
  message: 'Too many API requests, please slow down.',
  keyPrefix: 'api',
});

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX) || 30,
  message: 'Too many authentication attempts. Please try again later.',
  keyPrefix: 'auth',
});

const buildHealthPayload = async () => {
  let dbStatus = 'disconnected';
  try {
    await db.query('SELECT 1');
    dbStatus = 'connected';
  } catch {
    dbStatus = 'error';
  }
  const hasGeminiKey =
    Boolean(process.env.GEMINI_API_KEY) &&
    process.env.GEMINI_API_KEY !== 'your_gemini_api_key_here';

  return {
    status: dbStatus === 'connected' ? 'ok' : 'degraded',
    database: dbStatus,
    aiMode: hasGeminiKey ? 'gemini' : 'offline-fallback',
    uptimeSeconds: Math.round(process.uptime()),
    cache: getVectorCacheStats(),
    timestamp: new Date().toISOString(),
  };
};

// Health checks
app.get('/health', async (req, res) => {
  const payload = await buildHealthPayload();
  res.status(payload.status === 'ok' ? 200 : 503).json(payload);
});

app.get('/api/health', async (req, res) => {
  const payload = await buildHealthPayload();
  res.status(payload.status === 'ok' ? 200 : 503).json(payload);
});

app.use('/api/auth', authLimiter);
app.use('/api', apiLimiter, mainRouter);

// Serve uploaded profile avatars with cross-origin image support
const avatarsDir = path.join(process.cwd(), 'uploads', 'avatars');
if (!fs.existsSync(avatarsDir)) {
  fs.mkdirSync(avatarsDir, { recursive: true });
}
app.use(
  '/uploads/avatars',
  (req, res, next) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
  },
  express.static(avatarsDir)
);

// Serve built frontend + SPA fallback when frontend/dist exists
const frontendDistDir = path.resolve(process.cwd(), '..', 'frontend', 'dist');
const frontendIndexFile = path.join(frontendDistDir, 'index.html');
if (fs.existsSync(frontendIndexFile)) {
  app.use(express.static(frontendDistDir));
  app.get(/^(?!\/api(?:\/|$)|\/uploads(?:\/|$)|\/health$).*/, (req, res) => {
    res.sendFile(frontendIndexFile);
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

let httpServer = null;

// Global process error handlers
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', err => {
  console.error('Uncaught Exception thrown:', err);
});

const gracefulShutdown = async signal => {
  console.log(`\nReceived ${signal}. Gracefully shutting down...`);
  if (httpServer) {
    httpServer.close(async () => {
      try {
        await db.end();
        console.log('Database pool closed.');
      } catch (err) {
        console.error('Error closing DB pool:', err.message);
      }
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  } else {
    process.exit(0);
  }
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

// Start server
const startServer = async () => {
  try {
    const connection = await db.getConnection();
    console.log('Database connection established successfully.');
    connection.release();

    await runStartupMigrations();
    console.log('Database startup migrations verified.');

    httpServer = app.listen(port, err => {
      if (err) {
        console.error('Failed to start the server:', err.message);
        process.exit(1);
      }
      console.log(`Server running on port http://localhost:${port}`);
    });
  } catch (error) {
    console.error(
      'Failed to connect to the database. Server not started.',
      error.message
    );
    process.exit(1);
  }
};

startServer();
