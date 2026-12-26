/** Distributed fixed-window limiter; local fallback when Redis is unavailable. */
import { createClient } from 'redis';

let redisClient = null;
if (process.env.REDIS_URL) {
  redisClient = createClient({ url: process.env.REDIS_URL, disableOfflineQueue: true });
  redisClient.on('error', () => {});
  redisClient.connect().catch(() => {});
}

// Increment and expiry must be atomic: a crash between INCR and PEXPIRE
// otherwise leaves a permanent counter. Return the actual remaining TTL.
const INCREMENT_WINDOW = `
local count = redis.call('INCR', KEYS[1])
local ttl = redis.call('PTTL', KEYS[1])
if ttl < 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return {count, ttl}
`;

export function rateLimit({ windowMs = 60_000, max = 300, client = redisClient, namespace = 'fcp:rate' } = {}) {
  if (!Number.isSafeInteger(windowMs) || windowMs < 1 || !Number.isSafeInteger(max) || max < 1) {
    throw new TypeError('Rate limit window and maximum must be positive integers');
  }
  const buckets = new Map();
  let nextSweep = 0;
  return async (req, res, next) => {
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    let count;
    let resetAt;
    if (client?.isReady) {
      try {
        const [value, ttl] = await client.eval(INCREMENT_WINDOW, {
          keys: [`${namespace}:${key}`],
          arguments: [String(windowMs)],
        });
        count = Number(value);
        resetAt = Date.now() + Math.max(0, Number(ttl));
      } catch {
        // Explicit availability trade-off: fall back to the per-process window.
      }
    }
    if (count === undefined) {
      if (now >= nextSweep) {
        for (const [id, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(id);
        nextSweep = now + windowMs;
      }
      const current = buckets.get(key);
      const bucket = !current || now >= current.resetAt
        ? { count: 0, resetAt: now + windowMs }
        : current;
      bucket.count += 1;
      buckets.set(key, bucket);
      count = bucket.count;
      resetAt = bucket.resetAt;
    }
    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(Math.max(0, max - count)));
    res.setHeader('RateLimit-Reset', String(Math.ceil(resetAt / 1000)));
    if (count > max) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((resetAt - Date.now()) / 1000))));
      return res.status(429).json({ success: false, error: 'Rate Limit Exceeded', message: 'Too many requests. Please retry later.' });
    }
    return next();
  };
}
