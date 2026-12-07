import cors from 'cors';
import express from 'express';
import fs from 'fs';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';
import { config, isAiConfigured } from './config.js';
import { errorHandler } from './middleware/errorHandler.js';
import aiRouter from './routes/ai.js';
import materialsRouter from './routes/materials.js';
import roomsRouter from './routes/rooms.js';

const app = express();

// Trust Railway / reverse proxy X-Forwarded-For headers (required for rate limiting)
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    frameguard: { action: 'deny' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  })
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (config.nodeEnv === 'development' || config.nodeEnv === 'test') {
        return callback(null, true);
      }

      const allowedOrigins = (process.env.CLIENT_ORIGIN || '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

      for (const hostEnv of [
        process.env.RAILWAY_PUBLIC_DOMAIN,
        process.env.VERCEL_URL,
        process.env.VERCEL_BRANCH_URL,
        process.env.VERCEL_PROJECT_PRODUCTION_URL,
      ]) {
        if (hostEnv) allowedOrigins.push(`https://${hostEnv}`);
      }

      if (
        allowedOrigins.includes(origin) ||
        /^https:\/\/studyverse[a-z0-9-]*\.(vercel\.app|up\.railway\.app)$/.test(origin) ||
        origin === config.clientOrigin
      ) {
        return callback(null, true);
      }

      return callback(null, false);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '4mb' }));
app.use(express.urlencoded({ extended: true, limit: '4mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'StudyVerse AI Backend',
    aiConfigured: isAiConfigured(),
    model: config.geminiModel,
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/materials', materialsRouter);
app.use('/api/ai', aiRouter);
app.use('/api/rooms', roomsRouter);

app.use('/api/*', (req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `API route ${req.method} ${req.originalUrl} does not exist.`,
      retryable: false,
    },
  });
});

// Serve built client in standalone production (Railway / local build)
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, '../../client/dist');
if (!process.env.VERCEL && fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use(errorHandler);

if (!process.env.VERCEL && !process.env.VITEST && config.nodeEnv !== 'test') {
  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(`StudyVerse AI server listening on http://0.0.0.0:${config.port}`);
    console.log(`Gemini AI status: ${isAiConfigured() ? 'configured' : 'NOT configured (set GEMINI_API_KEY in environment)'}`);
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2000).unref();
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

export default app;
