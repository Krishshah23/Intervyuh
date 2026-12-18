import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

function limiter({ windowMs, limit, message, keyGenerator }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => env.rateLimitDisabled,
    message: { success: false, message },
    ...(keyGenerator ? { keyGenerator } : {}),
  });
}

/** Broad safety net for the whole API, per client IP. */
export const apiLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  message: 'Too many requests. Please slow down and try again shortly.',
});

/** Login and registration, per client IP. */
export const authLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: 'Too many attempts. Please try again later.',
});

/** Password reset emails, per client IP. */
export const passwordResetLimiter = limiter({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: 'Too many reset requests. Please try again in an hour.',
});

/** Paid AI calls, per signed-in user (must run after `protect`). */
export const aiLimiter = limiter({
  windowMs: 60 * 60 * 1000,
  limit: 40,
  message: "You've used the AI features a lot in the last hour. Please try again later.",
  keyGenerator: (req) => `user:${req.user._id}`,
});
