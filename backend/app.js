import express from 'express';
import cors from 'cors';
import healthRouter from './routes/health.js';
import planRouter from './routes/plan.js';

const app = express();
const PORT = process.env.PORT || 5001;
app.disable('x-powered-by');

// ============================================================================
// 1. SECURITY & LOGGING MIDDLEWARE
// ============================================================================

// JSON body parsing with reasonable size limit
app.use(express.json({ limit: '100kb' }));

// Low-risk security headers for the JSON API. The frontend owns its own CSP.
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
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
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept'],
    credentials: false,
  })
);

// Privacy-preserving request logging (avoid logging sensitive financial data / payload bodies)
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    // Log only method, sanitized path, status, and duration — NEVER request body or income details
    if (process.env.NODE_ENV !== 'test') {
      const sanitizedUrl = req.originalUrl.split('?')[0];
      console.log(`[API] ${req.method} ${sanitizedUrl} ${res.statusCode} - ${duration}ms`);
    }
  });
  next();
});

// ============================================================================
// 2. ROUTE MOUNTING
// ============================================================================

// Mount API routes under /api
app.use('/api', healthRouter);
app.use('/api', planRouter);

// 404 handler for unrecognized routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Not Found',
    message: `Cannot ${req.method} ${req.originalUrl}`,
  });
});

// Global error handling middleware
app.use((err, req, res, next) => {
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
