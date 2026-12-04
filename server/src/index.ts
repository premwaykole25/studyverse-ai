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
  })
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (config.nodeEnv === 'development') return callback(null, true);

      const allowedOrigins = (process.env.CLIENT_ORIGIN || '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

      if (process.env.RAILWAY_PUBLIC_DOMAIN) {
        allowedOrigins.push(`https://${process.env.RAILWAY_PUBLIC_DOMAIN}`);
      }
      if (process.env.VERCEL_URL) {
        allowedOrigins.push(`https://${process.env.VERCEL_URL}`);
      }
      if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
        allowedOrigins.push(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
      }

      if (
        allowedOrigins.includes(origin) ||
        origin.endsWith('.up.railway.app') ||
        origin.endsWith('.vercel.app') ||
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

if (!process.env.VERCEL) {
  app.listen(config.port, '0.0.0.0', () => {
    console.log(`StudyVerse AI server listening on http://0.0.0.0:${config.port}`);
    console.log(`Gemini AI status: ${isAiConfigured() ? 'configured' : 'NOT configured (set GEMINI_API_KEY in environment)'}`);
  });
}

export default app;
