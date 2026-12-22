import 'server-only';
import { getIP } from '@better-auth/core/utils/ip';
import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { consumeRateLimit, type RateLimitRule } from '@/lib/security/rate-limit';

/**
 * Per-route limits for application endpoints (auth endpoints are limited by Better Auth).
 * Windows are in seconds. Tuned so normal reading/editing never hits them while bulk
 * scraping, upstream amplification and AI cost abuse do.
 */
export const ROUTE_LIMITS = {
  publicSearch: { window: 60, max: 30 },
  maktabahDiscover: { window: 60, max: 30 },
  maktabahImport: { window: 60, max: 10 },
  /** The reader fetches up to 5 pages per page turn (priority + look-ahead, with retry). */
  maktabahPage: { window: 60, max: 240 },
  maktabahPrefetch: { window: 60, max: 120 },
  aiTextPerUser: { window: 60, max: 20 },
  digitizeAiPerUser: { window: 60, max: 60 },
  uploadPerUser: { window: 60, max: 20 },
} as const satisfies Record<string, RateLimitRule>;

export type RouteLimitName = keyof typeof ROUTE_LIMITS;

/**
 * Resolves the client IP exactly as Better Auth does (same AUTH_IP_HEADERS /
 * AUTH_TRUSTED_PROXIES configuration), so app and auth limits key on the same address.
 */
export function getClientIp(request: Request): string | null {
  return getIP(request, auth.options);
}

/**
 * Applies a named limit and returns a 429 response when exceeded, otherwise null.
 * Pass `userId` for per-account limits on authenticated endpoints; anonymous endpoints
 * are keyed by client IP (requests without a trustworthy IP share one bucket).
 */
export async function enforceRateLimit(
  request: Request,
  name: RouteLimitName,
  userId?: string,
): Promise<NextResponse | null> {
  const subject = userId ? `user:${userId}` : `ip:${getClientIp(request) ?? 'unknown'}`;
  const decision = await consumeRateLimit(`app:${name}:${subject}`, ROUTE_LIMITS[name]);
  if (decision.allowed) return null;

  const retryAfter = decision.retryAfter ?? ROUTE_LIMITS[name].window;
  const message = 'Terlalu banyak permintaan. Silakan coba lagi sebentar lagi.';
  return NextResponse.json(
    { ok: false, error: message, message, retryAfter },
    { status: 429, headers: { 'Retry-After': String(retryAfter) } },
  );
}
