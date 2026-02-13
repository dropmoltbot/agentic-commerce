import { Context, Next } from 'hono';
import { logger } from '../utils/logger';

// Simple in-memory rate limiter
interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
}

const limits = new Map<string, { count: number; resetTime: number }>();

const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const RATE_LIMIT_COUNT = 20; // Per minute

export const rateLimit = async (c: Context, next: Next): Promise<RateLimitResult> => {
  const ip = c.req.header('X-Forwarded-For') || c.req.header('X-Real-IP') || 'unknown';

  const now = Date.now();
  const record = limits.get(ip);

  // Reset if expired
  if (record && record.resetTime < now) {
    limits.delete(ip);
  }

  // Increment or create
  let counter = 0;
  if (record) {
    counter = record.count + 1;
  } else {
    counter = 1;
    limits.set(ip, { count: counter, resetTime: now + RATE_LIMIT_WINDOW });
  }

  const remaining = RATE_LIMIT_COUNT - counter;

  const result: RateLimitResult = {
    success: remaining >= 0,
    limit: RATE_LIMIT_COUNT,
    remaining,
    reset: now + RATE_LIMIT_WINDOW,
  };

  if (!result.success) {
    logger.warn('Rate limit exceeded', { ip });
    return result;
  }

  c.header('X-RateLimit-Limit', String(result.limit));
  c.header('X-RateLimit-Remaining', String(result.remaining));
  c.header('X-RateLimit-Reset', String(Math.ceil(result.reset / 1000)));

  await next();
  return result;
};