import 'server-only';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { twoFactor } from 'better-auth/plugins';
import { db } from '@/db';
import * as schema from '@/db/schema';
import { consumeRateLimit } from '@/lib/security/rate-limit';

function resolveTrustedOrigins(): string[] {
  const origins = new Set<string>();
  const envUrls = [
    process.env.BETTER_AUTH_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    ...(process.env.BETTER_AUTH_TRUSTED_ORIGINS?.split(',') ?? []),
  ];

  for (const raw of envUrls) {
    const trimmed = raw?.trim();
    if (!trimmed) continue;
    try {
      origins.add(new URL(trimmed).origin);
    } catch {
      // Ignore malformed env origin entries rather than crashing boot.
    }
  }

  // Allow local loopback dev origins when testing locally even if .env holds the production domain.
  if (process.env.NODE_ENV !== 'production') {
    origins.add('http://localhost:3000');
    origins.add('http://127.0.0.1:3000');
    origins.add('http://localhost:3001');
    origins.add('http://127.0.0.1:3001');
  }

  return Array.from(origins);
}

function parseCsvEnv(name: string): string[] | undefined {
  const values = process.env[name]
    ?.split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  return values && values.length > 0 ? values : undefined;
}

const configuredBaseUrl = process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL;
const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? '';
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? '';

/** Safe server-only check (never exposes client secret to browser bundles). */
export function isGoogleOAuthConfigured(): boolean {
  return googleClientId.length > 0 && googleClientSecret.length > 0;
}

export const auth = betterAuth({
  appName: 'Nahdlatut Turats',
  trustedOrigins: resolveTrustedOrigins(),
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: {
      user: schema.users,
      session: schema.sessions,
      account: schema.accounts,
      verification: schema.verifications,
      twoFactor: schema.twoFactor,
    },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
  },
  ...(isGoogleOAuthConfigured()
    ? {
        socialProviders: {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
            prompt: 'select_account' as const,
          },
        },
        account: {
          accountLinking: {
            enabled: true,
            trustedProviders: ['google'],
          },
        },
      }
    : {}),
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // rotate daily
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5,
    },
  },
  rateLimit: {
    // Counters live in Redis (atomic, survive deploys, shared across replicas) with an
    // in-process fallback when Redis is unreachable. Sessions stay in PostgreSQL: this is
    // `customStorage`, not `secondaryStorage`.
    customStorage: {
      consume: (key, rule) => consumeRateLimit(`auth:${key}`, rule),
    },
    // Built-in rules still apply: /sign-in 3 per 10s, /two-factor/* 3 per 10s.
    customRules: {
      // Caps mass self-registration (each account also gets its own AI quota).
      '/sign-up/email': { window: 60 * 60, max: 5 },
    },
  },
  advanced: {
    useSecureCookies:
      process.env.NODE_ENV === 'production' &&
      (configuredBaseUrl ? configuredBaseUrl.startsWith('https://') : true),
    // Client IP resolution behind the reverse proxy. Defaults (x-forwarded-for, single
    // value only) apply when unset. Behind Cloudflare set AUTH_IP_HEADERS=cf-connecting-ip;
    // with a known proxy chain set AUTH_TRUSTED_PROXIES to the proxy IPs/CIDRs.
    ipAddress: {
      ipAddressHeaders: parseCsvEnv('AUTH_IP_HEADERS'),
      trustedProxies: parseCsvEnv('AUTH_TRUSTED_PROXIES'),
    },
  },
  plugins: [twoFactor({ issuer: 'Nahdlatut Turats' })],
});
