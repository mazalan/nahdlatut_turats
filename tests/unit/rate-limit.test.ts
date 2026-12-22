import { describe, expect, it } from 'vitest';
import { MemoryRateLimiter } from '@/lib/security/rate-limit-memory';

describe('MemoryRateLimiter (fallback when Redis is unreachable)', () => {
  const rule = { window: 10, max: 3 };

  it('allows up to max requests per window, then blocks with retryAfter', () => {
    const limiter = new MemoryRateLimiter();
    const t0 = 1_000_000;
    expect(limiter.consume('ip-1', rule, t0).allowed).toBe(true);
    expect(limiter.consume('ip-1', rule, t0 + 1).allowed).toBe(true);
    expect(limiter.consume('ip-1', rule, t0 + 2).allowed).toBe(true);
    expect(limiter.consume('ip-1', rule, t0 + 3_000)).toEqual({ allowed: false, retryAfter: 7 });
  });

  it('starts a fresh window after expiry and keeps keys independent', () => {
    const limiter = new MemoryRateLimiter();
    const t0 = 2_000_000;
    for (let i = 0; i < 3; i++) limiter.consume('ip-1', rule, t0);
    expect(limiter.consume('ip-2', rule, t0).allowed).toBe(true);
    expect(limiter.consume('ip-1', rule, t0 + 10_000).allowed).toBe(true);
  });

  it('stays bounded under a flood of distinct keys', () => {
    const limiter = new MemoryRateLimiter(100);
    for (let i = 0; i < 1_000; i++) limiter.consume(`spoofed-${i}`, rule, 3_000_000);
    expect(limiter.consume('legit', rule, 3_000_000).allowed).toBe(true);
  });
});
