import { userFromAuthHeader } from '../utils/auth.js';
import { getCache } from '../cache/cache.js';
import { config } from '../config/env.js';
import { AppError } from '../utils/errors.js';

/** Attaches req.user (or null) from the Bearer token. */
export function authenticate(req, _res, next) {
  req.user = userFromAuthHeader(req.headers.authorization);
  next();
}

/** Rejects unauthenticated requests. */
export function requireAuth(req, _res, next) {
  if (!req.user) return next(new AppError('authentication required', 401));
  next();
}

/**
 * Fixed-window rate limiter backed by the cache layer (Redis in prod).
 * Keyed by client IP; returns 429 once the window budget is exceeded.
 */
export function rateLimit(req, res, next) {
  const cache = getCache();
  const ip = req.ip || req.headers['x-forwarded-for'] || 'unknown';
  const key = `ratelimit:${ip}`;
  cache
    .incrWithExpiry(key, config.rateLimitWindow)
    .then((count) => {
      res.setHeader('X-RateLimit-Limit', config.rateLimitMax);
      res.setHeader('X-RateLimit-Remaining', Math.max(0, config.rateLimitMax - count));
      if (count > config.rateLimitMax) {
        return next(new AppError('rate limit exceeded, slow down', 429));
      }
      next();
    })
    .catch(() => next()); // never block traffic if the limiter errors
}

/** Central error handler -> consistent JSON shape. */
export function errorHandler(err, _req, res, _next) {
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: err.message || 'internal server error' });
}

/** Wrap async route handlers so thrown errors reach errorHandler. */
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
