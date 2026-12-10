import 'dotenv/config';
import http from 'http';
import crypto from 'crypto';
import express from 'express';
import cors from 'cors';
import compression from 'compression';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';

import { connectDatabase, getDbMode } from './config/db.js';
import { ensureSeedData } from './seeds/seedData.js';
import { setSocketIO } from './utils/realtime.js';
import { ensureDefaultWorkspaceAndBackfill } from './utils/workspaceScope.js';
import { getCacheStats } from './utils/cache.js';
import { User } from './models/index.js';
import { requestCycleMiddleware } from './middleware/requestCycle.js';
   
import authRoutes from './routes/auth.js';
import monitorRoutes from './routes/monitor.js';
import taskRoutes from './routes/tasks.js';
import sessionRoutes from './routes/sessions.js';
import workspaceRoutes from './routes/workspace.js';
import intelligenceRoutes from './routes/intelligence.js';

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim());

if (!process.env.VERCEL) {
  const io = new SocketIOServer(server, {
    cors: {
      origin: allowedOrigins,
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
      credentials: true,
    },
  });

  setSocketIO(io);

  io.on('connection', async (socket) => {
    const token = socket.handshake.auth?.token;
    let userId = null;

    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'taskflow_dev_secret');
        userId = decoded.sub;
        socket.join(`user:${userId}`);
        const wsUser = await User.findById(userId).select('workspaceId').lean();
        if (wsUser?.workspaceId) {
          socket.join(`workspace:${wsUser.workspaceId.toString()}`);
        }
      } catch {
        // Unauthenticated socket
      }
    }

    socket.on('presence:heartbeat', async () => {
      if (!userId) return;
      await User.findByIdAndUpdate(userId, { lastHeartbeatAt: new Date() }).catch(() => {});
    });

    socket.on('disconnect', () => {});
  });
}

// Security, compression & middleware
app.use(compression());
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(
  cors({
    origin: process.env.VERCEL ? true : allowedOrigins,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(requestCycleMiddleware);
app.use(morgan('dev'));

// Multi-user NAT-friendly rate limiters (key authenticated requests by bearer token hash)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 6000,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const auth = req.headers.authorization;
    if (auth && auth.startsWith('Bearer ')) {
      return `tok:${crypto.createHash('sha256').update(auth).digest('hex').slice(0, 16)}`;
    }
    return req.ip || 'anonymous';
  },
});
app.use('/api', apiLimiter);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 80,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please wait a few minutes.' },
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// Ensure DB connection + one-time seed
let initialized = false;
let lastDbError = null;

export async function ensureAppReady() {
  try {
    await connectDatabase();
    if (!initialized) {
      const seedResult = await ensureSeedData();
      const defaultWs = await ensureDefaultWorkspaceAndBackfill();
      console.log('[Bootstrap] Seed check:', seedResult, '| Workspace:', defaultWs?.inviteCode);
      initialized = true;
    }
    lastDbError = null;
  } catch (err) {
    lastDbError = err?.message || 'Database connection unavailable';
    throw err;
  }
}

app.use('/api', async (req, res, next) => {
  if (req.path === '/health') {
    return next();
  }
  try {
    await ensureAppReady();
    next();
  } catch (err) {
    res.status(503).json({
      error: err.message || 'Database connection unavailable',
    });
  }
});

// Root & Health endpoints
app.get(['/', '/api'], (_req, res) => {
  res.json({
    status: 'ok',
    service: 'TaskFlow API',
    version: '1.0.0',
    dbMode: getDbMode(),
    dbReady: initialized,
    endpoints: {
      health: '/api/health',
      demoAccounts: '/api/auth/demo-accounts',
      auth: '/api/auth',
      monitor: '/api/monitor/live',
      analytics: '/api/monitor/analytics',
      tasks: '/api/tasks',
      sessions: '/api/sessions',
      workspace: '/api/workspace/bootstrap',
      intelligence: '/api/intelligence/brief',
    },
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/health', (_req, res) => {
  const status = !process.env.MONGODB_URI && (process.env.VERCEL || process.env.NODE_ENV === 'production')
    ? 'needs_mongodb_uri'
    : lastDbError
    ? 'db_error'
    : initialized
    ? 'ok'
    : 'starting';

  res.json({
    status,
    service: 'taskflow-api',
    dbMode: getDbMode(),
    cache: getCacheStats(),
    ...(lastDbError ? { dbError: lastDbError } : {}),
    timestamp: new Date().toISOString(),
  });
});

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/monitor', monitorRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/workspace', workspaceRoutes);
app.use('/api/intelligence', intelligenceRoutes);

// 404 handler
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('[API Error]', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
});

const PORT = Number(process.env.PORT) || 5000;

if (!process.env.VERCEL) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[TaskFlow API] Listening on http://0.0.0.0:${PORT}`);
    ensureAppReady()
      .then(() => {
        console.log(`[TaskFlow API] Database ready (${getDbMode()})`);
      })
      .catch((err) => {
        console.error('[DB Warmup Warning] API listening, waiting for MongoDB:', err.message);
      });
  });
}

export { app };
export default app;
