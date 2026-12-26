/** Redis-backed limiter for multi-instance deployments with a documented local fallback. */
import { createClient } from 'redis';

const buckets = new Map();
let redisClient = null;
let redisReady = false;
if (process.env.REDIS_URL) {
  redisClient = createClient({ url: process.env.REDIS_URL });
  redisClient.on('error', () => { redisReady = false; });
  redisClient.connect().then(() => { redisReady = true; }).catch(() => { redisReady = false; });
}

export function rateLimit({ windowMs = 60_000, max = 300 } = {}) {
  return async (req, res, next) => {
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    if (redisReady && redisClient) {
      const redisKey = `fcp:rate:${key}`;
      const count = await redisClient.incr(redisKey).catch(() => null);
      if (count !== null && count === 1) await redisClient.pExpire(redisKey, windowMs).catch(() => {});
      if (count !== null) {
        res.setHeader('RateLimit-Limit', String(max));
        res.setHeader('RateLimit-Remaining', String(Math.max(0, max - count)));
        res.setHeader('RateLimit-Reset', String(Math.ceil((now + windowMs) / 1000)));
        if (count > max) return res.status(429).json({ success: false, error: 'Rate Limit Exceeded', message: 'Too many requests. Please retry later.' });
        return next();
      }
    }
    const current = buckets.get(key);
    const bucket = !current || now >= current.resetAt
      ? { count: 0, resetAt: now + windowMs }
      : current;
    bucket.count += 1;
    buckets.set(key, bucket);
    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(Math.max(0, max - bucket.count)));
    res.setHeader('RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));
    if (bucket.count > max) {
      return res.status(429).json({ success: false, error: 'Rate Limit Exceeded', message: 'Too many requests. Please retry later.' });
    }
    return next();
  };
}

