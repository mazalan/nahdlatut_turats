import 'server-only';
import {
  MemoryRateLimiter,
  type RateLimitDecision,
  type RateLimitRule,
} from '@/lib/security/rate-limit-memory';
import { getRedis } from '@/lib/security/redis';

export type { RateLimitDecision, RateLimitRule };

const KEY_PREFIX = 'nt:rl:';

/**
 * Atomic fixed-window counter: INCR, set the expiry on the first hit, and return the
 * count with the remaining TTL. One round trip, so concurrent requests cannot all pass
 * a stale read.
 */
const CONSUME_SCRIPT = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
local ttl = redis.call('TTL', KEYS[1])
if ttl < 0 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return { current, ttl }
`;

const globalForLimiter = globalThis as unknown as {
  ntMemoryLimiter?: MemoryRateLimiter;
  ntRedisRetryAt?: number;
};
const memoryLimiter = (globalForLimiter.ntMemoryLimiter ??= new MemoryRateLimiter());

/** After a Redis failure, skip it so an outage does not add latency to every request. */
const REDIS_COOLDOWN_MS = process.env.NODE_ENV === 'production' ? 15_000 : 300_000;

function parseScriptResult(raw: unknown): { count: number; ttl: number } | null {
  if (!Array.isArray(raw) || raw.length !== 2) return null;
  const [count, ttl] = raw;
  if (typeof count !== 'number' || typeof ttl !== 'number') return null;
  return { count, ttl };
}

/**
 * Records one request for `key` and decides whether it is allowed. Uses Redis when it is
 * configured and reachable; otherwise falls back to a per-process limiter.
 */
export async function consumeRateLimit(
  key: string,
  rule: RateLimitRule,
): Promise<RateLimitDecision> {
  const redis = getRedis();
  const redisCoolingDown = (globalForLimiter.ntRedisRetryAt ?? 0) > Date.now();
  if (redis && redis.status !== 'end' && redis.status !== 'close' && !redisCoolingDown) {
    try {
      const raw: unknown = await redis.eval(CONSUME_SCRIPT, 1, `${KEY_PREFIX}${key}`, rule.window);
      const result = parseScriptResult(raw);
      if (result) {
        const allowed = result.count <= rule.max;
        return { allowed, retryAfter: allowed ? null : Math.max(1, result.ttl) };
      }
    } catch (err: unknown) {
      globalForLimiter.ntRedisRetryAt = Date.now() + REDIS_COOLDOWN_MS;
      const label = process.env.NODE_ENV === 'production' ? '15s' : '5m';
      console.warn(
        `[rate-limit] redis unavailable, using in-memory fallback for ${label}:`,
        err instanceof Error ? err.message : String(err),
      );
    }
  }
  return memoryLimiter.consume(key, rule);
}
