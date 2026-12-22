import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { users } from '@/db/schema';
import { auth } from '@/lib/auth';
import {
  assertPermission,
  UnauthorizedError,
  type Permission,
  type UserRole,
} from '@/lib/rbac';

export interface VerifiedSession {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  twoFactorEnabled: boolean;
  createdAt: Date;
}

/** Memoized per request (React `cache`): layout, page and nested components share one lookup. */
export const getSessionOrNull = cache(async (): Promise<VerifiedSession | null> => {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) {
      return null;
    }

    const [record] = await db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        role: users.role,
        twoFactorEnabled: users.twoFactorEnabled,
        isActive: users.isActive,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, session.user.id))
      .limit(1);

    if (!record || !record.isActive) {
      return null;
    }

    return {
      userId: record.id,
      email: record.email,
      name: record.name,
      role: record.role,
      twoFactorEnabled: record.twoFactorEnabled,
      createdAt: record.createdAt,
    };
  } catch (err: unknown) {
    // Re-throw schema/config errors during development so real bugs are never hidden.
    if (err instanceof Error && err.name === 'BetterAuthError') {
      throw err;
    }
    return null;
  }
});

export async function requireSession(): Promise<VerifiedSession> {
  const session = await getSessionOrNull();
  if (!session) {
    throw new UnauthorizedError();
  }
  return session;
}

export async function requirePermission(permission: Permission): Promise<VerifiedSession> {
  const session = await requireSession();
  assertPermission(session.role, permission);
  return session;
}
