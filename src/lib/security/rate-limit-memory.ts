export interface RateLimitRule {
  /** Window length in seconds. */
  window: number;
  /** Maximum requests allowed per window. */
  max: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  /** Seconds until the window frees up when blocked, otherwise null. */
  retryAfter: number | null;
}

/**
 * Per-process fixed-window limiter. Used as the fallback when Redis is unreachable so
 * protection degrades to "per instance" instead of disappearing.
 */
export class MemoryRateLimiter {
  private readonly buckets = new Map<string, { count: number; resetAt: number }>();

  constructor(private readonly maxKeys = 50_000) {}

  consume(key: string, rule: RateLimitRule, nowMs: number = Date.now()): RateLimitDecision {
    const existing = this.buckets.get(key);
    if (!existing || existing.resetAt <= nowMs) {
      this.evictIfFull(nowMs);
      this.buckets.set(key, { count: 1, resetAt: nowMs + rule.window * 1000 });
      return { allowed: rule.max >= 1, retryAfter: rule.max >= 1 ? null : rule.window };
    }

    if (existing.count >= rule.max) {
      return { allowed: false, retryAfter: Math.max(1, Math.ceil((existing.resetAt - nowMs) / 1000)) };
    }

    existing.count += 1;
    return { allowed: true, retryAfter: null };
  }

  /** Bounds memory under a flood of distinct keys (e.g. spoofed IPs). */
  private evictIfFull(nowMs: number): void {
    if (this.buckets.size < this.maxKeys) return;
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= nowMs) this.buckets.delete(key);
    }
    if (this.buckets.size >= this.maxKeys) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey !== undefined) this.buckets.delete(oldestKey);
    }
  }
}
