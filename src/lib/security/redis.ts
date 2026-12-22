import 'server-only';
import { Redis } from 'ioredis';

const globalForRedis = globalThis as unknown as {
  ntRedis?: Redis | null;
  ntRedisLastErrAt?: number;
};

const ERR_LOG_COOLDOWN_MS = process.env.NODE_ENV === 'production' ? 30_000 : 300_000;

/**
 * Shared Redis client for rate limiting, or null when `REDIS_URL` is not configured.
 *
 * Commands issued while the connection is still opening are queued (so the first
 * requests after boot are counted in Redis), but every command is bounded by
 * `commandTimeout` and a single retry, so an outage surfaces within about a second as an
 * error the caller degrades from instead of hanging requests.
 */
export function getRedis(): Redis | null {
  if (globalForRedis.ntRedis !== undefined) {
    return globalForRedis.ntRedis;
  }

  const url = process.env.REDIS_URL?.trim();
  if (!url) {
    globalForRedis.ntRedis = null;
    return null;
  }

  const isProd = process.env.NODE_ENV === 'production';
  const client = new Redis(url, {
    lazyConnect: false,
    enableOfflineQueue: isProd,
    maxRetriesPerRequest: 1,
    connectTimeout: 2_000,
    commandTimeout: 1_000,
    retryStrategy(times) {
      // Stop reconnect storms in local dev when docker hostname `redis` is absent.
      if (!isProd && times >= 2) return null;
      return Math.min(times * 2_000, 30_000);
    },
  });

  // Throttle repeated connection error logs so local dev consoles stay readable.
  client.on('error', (err: Error) => {
    const now = Date.now();
    if ((globalForRedis.ntRedisLastErrAt ?? 0) + ERR_LOG_COOLDOWN_MS > now) return;
    globalForRedis.ntRedisLastErrAt = now;
    console.warn('[redis] unavailable (using in-memory fallback):', err.message);
  });

  globalForRedis.ntRedis = client;
  return client;
}
