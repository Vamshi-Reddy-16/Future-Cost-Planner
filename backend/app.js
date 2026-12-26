import express from 'express';
import cors from 'cors';
import healthRouter from './routes/health.js';
import planRouter from './routes/plan.js';
import financialIntelligenceRouter from './routes/financial-intelligence.js';
import authRouter from './routes/auth.js';
import workspaceRouter from './routes/workspace.js';
import reportsRouter from './routes/reports.js';
import { connectDatabase, databaseStatus } from './db/connection.js';
import crypto from 'node:crypto';
import { rateLimit } from './middleware/rate-limit.js';
import { prometheusMetrics, recordRequest } from './services/metrics.js';

const app = express();
const PORT = process.env.PORT || 5001;
app.disable('x-powered-by');

// ============================================================================
// 1. SECURITY & LOGGING MIDDLEWARE
// ============================================================================

app.use((req, res, next) => {
  const requestId = crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-ID', requestId);
  next();
});

// Low-risk security headers for the JSON API. The frontend owns its own CSP.
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.use((req, res, next) => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) || !req.headers.cookie) return next();
  const origin = req.headers.origin;
  const configured = (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((item) => item.trim());
  let sameHost = false;
  try { sameHost = origin ? new URL(origin).host === req.headers.host : false; } catch { sameHost = false; }
  if (origin && !sameHost && !configured.includes(origin)) return res.status(403).json({ success: false, message: 'Cross-site state-changing request rejected.' });
  next();
});

// Configure CORS only when needed (e.g. cross-origin calls in development or configured origins)
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim())
  : ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173', 'http://127.0.0.1:4173'];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile apps, curl, Vite proxy)
      if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV === 'development') {
        return callback(null, true);
      }
      return callback(new Error('Cross-Origin Request Blocked by CORS policy'));
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept'],
    credentials: true,
  })
);

// Privacy-preserving request logging (avoid logging sensitive financial data / payload bodies)
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    // Log only method, sanitized path, status, and duration — NEVER request body or income details
    const sanitizedUrl = typeof req.route?.path === 'string' ? req.route.path : 'unmatched';
    recordRequest(req.method, sanitizedUrl, res.statusCode, duration);
    if (process.env.NODE_ENV !== 'test') {
      console.log(JSON.stringify({ timestamp: new Date().toISOString(), level: 'info', requestId: req.requestId, method: req.method, path: sanitizedUrl, status: res.statusCode, durationMs: duration }));
    }
  });
  next();
});

// Bound API traffic and payloads after common headers/logging.
app.use('/api', rateLimit({ windowMs: 60_000, max: Number(process.env.API_RATE_LIMIT_PER_MINUTE || 300) }));
app.use(express.json({ limit: '100kb' }));

// ============================================================================
// 2. ROUTE MOUNTING
// ============================================================================

// Mount API routes under /api
app.use('/api', healthRouter);
app.use('/api', planRouter);
app.use('/api', financialIntelligenceRouter);
app.use('/api', authRouter);
app.use('/api', workspaceRouter);
app.use('/api', reportsRouter);
app.get('/api/persistence/health', (req, res) => res.json({ success: true, data: databaseStatus() }));
app.get('/metrics', (req, res) => { res.type('text/plain').send(prometheusMetrics()); });

// 404 handler for unrecognized routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Not Found',
    message: 'The requested endpoint does not exist.',
  });
});

// Global error handling middleware
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ success: false, error: 'Payload Too Large', message: 'Request exceeds the 100 KB limit.' });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      error: 'Malformed JSON',
      message: 'The request payload contains malformed or unparseable JSON.',
    });
  }

  if (err.message && err.message.includes('CORS')) {
    return res.status(403).json({
      success: false,
      error: 'CORS Forbidden',
      message: err.message,
    });
  }

  // Generic sanitized fallback
  res.status(500).json({
    success: false,
    error: 'Internal Server Error',
    message: 'An unexpected internal error occurred.',
  });
});

// ============================================================================
// 3. SERVER BOOTSTRAP
// ============================================================================

let server = null;

// Only start listening if not running in test mode
if (process.env.NODE_ENV !== 'test') {
  connectDatabase().then((state) => { if (state.status === 'unavailable') console.warn('[Future Cost Planner] MongoDB unavailable; anonymous mode remains active.'); });
  server = app.listen(PORT, () => {
    console.log(`[Future Cost Planner Backend] Listening on port ${PORT} (http://localhost:${PORT})`);
  });

  const shutdown = (signal) => {
    console.log(`[Future Cost Planner Backend] Received ${signal}; shutting down.`);
    server.close(() => process.exit(0));
  };
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}

export { app, server };
export default app;
