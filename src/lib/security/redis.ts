import 'server-only';
import { Redis } from 'ioredis';

const globalForRedis = globalThis as unknown as {
  ntRedis?: Redis | null;
};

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

  const client = new Redis(url, {
    lazyConnect: false,
    enableOfflineQueue: true,
    maxRetriesPerRequest: 1,
    connectTimeout: 2_000,
    commandTimeout: 1_000,
  });
  // Without a listener ioredis logs every reconnect failure as an unhandled error event.
  client.on('error', (err: Error) => {
    console.error('[redis] connection error:', err.message);
  });

  globalForRedis.ntRedis = client;
  return client;
}
