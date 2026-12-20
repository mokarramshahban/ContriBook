const buckets = new Map();

/**
 * Lightweight in-memory sliding-window rate limiter for auth endpoints.
 */
export function createRateLimiter({ windowMs = 60 * 1000, max = 5 } = {}) {
  return (req, res, next) => {
    const key = `${req.ip || req.socket?.remoteAddress || 'unknown'}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    const entry = buckets.get(key);

    if (!entry || now > entry.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      req.rateLimit = { limit: max, remaining: Math.max(0, max - 1) };
      res.setHeader('X-RateLimit-Remaining', String(req.rateLimit.remaining));
      return next();
    }

    entry.count += 1;
    req.rateLimit = { limit: max, remaining: Math.max(0, max - entry.count) };
    res.setHeader('X-RateLimit-Remaining', String(req.rateLimit.remaining));

    if (entry.count > max) {
      return res.status(429).json({
        error: 'Too many login attempts. Please wait a minute and try again.',
      });
    }

    return next();
  };
}
