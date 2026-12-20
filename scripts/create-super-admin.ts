/**
 * CLI Bootstrap / Recovery Script for Super Admin account (for VPS/Easypanel).
 * Uses Better Auth's native `hashPassword` so accounts work identically to web sign-in.
 *
 * Usage:
 *   bun run auth:create-admin -- --email=admin@domain.id --password=StrongPass123 --name="Super Admin"
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... ADMIN_NAME=... bun run auth:create-admin
 */
import { randomUUID } from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from '../src/db/schema';
import { DEFAULT_ROLES } from '../src/lib/data/rbac-defaults';

function getArg(flag: string, envKey: string, fallback = ''): string {
  const prefix = `--${flag}=`;
  const match = process.argv.find((a) => a.startsWith(prefix));
  if (match) return match.slice(prefix.length).trim();
  return (process.env[envKey] ?? fallback).trim();
}

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL belum diatur di .env');
  }

  const email = getArg('email', 'ADMIN_EMAIL').toLowerCase();
  const password = getArg('password', 'ADMIN_PASSWORD');
  const name = getArg('name', 'ADMIN_NAME', 'Super Admin Nahdlatut Turats');

  if (!email || !email.includes('@')) {
    throw new Error('Sertakan email valid via --email=... atau ADMIN_EMAIL=...');
  }
  if (password.length < 10) {
    throw new Error('Kata sandi minimal 10 karakter via --password=... atau ADMIN_PASSWORD=...');
  }

  const pool = new Pool({ connectionString });
  const db = drizzle(pool, { schema });

  try {
    const superRole = DEFAULT_ROLES.find((r) => r.id === 'role-super-admin');
    if (superRole) {
      await db
        .insert(schema.roles)
        .values({
          id: superRole.id,
          slug: superRole.slug,
          name: superRole.name,
          level: superRole.level,
          description: superRole.description,
          isSystem: superRole.isSystem,
        })
        .onConflictDoNothing();
    }

    const passwordHash = await hashPassword(password);
    const [existing] = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, email))
      .limit(1);

    let userId: string;
    if (existing) {
      userId = existing.id;
      await db
        .update(schema.users)
        .set({
          name,
          role: 'super_admin',
          roleId: 'role-super-admin',
          emailVerified: true,
          isActive: true,
          updatedAt: new Date(),
        })
        .where(eq(schema.users.id, userId));

      const [credAcc] = await db
        .select({ id: schema.accounts.id })
        .from(schema.accounts)
        .where(
          and(
            eq(schema.accounts.userId, userId),
            eq(schema.accounts.providerId, 'credential'),
          ),
        )
        .limit(1);

      if (credAcc) {
        await db
          .update(schema.accounts)
          .set({ password: passwordHash, updatedAt: new Date() })
          .where(eq(schema.accounts.id, credAcc.id));
      } else {
        await db.insert(schema.accounts).values({
          id: randomUUID(),
          accountId: userId,
          providerId: 'credential',
          userId,
          password: passwordHash,
        });
      }
      console.log(`[auth] Akun Super Admin diperbarui: ${email}`);
    } else {
      userId = randomUUID();
      await db.insert(schema.users).values({
        id: userId,
        name,
        email,
        role: 'super_admin',
        roleId: 'role-super-admin',
        emailVerified: true,
        isActive: true,
      });

      await db.insert(schema.accounts).values({
        id: randomUUID(),
        accountId: userId,
        providerId: 'credential',
        userId,
        password: passwordHash,
      });
      console.log(`[auth] Akun Super Admin baru dibuat: ${email}`);
    }

    await db.insert(schema.auditLogs).values({
      id: randomUUID(),
      actorId: userId,
      action: 'auth.cli_super_admin_provisioned',
      targetType: 'users',
      targetId: userId,
      metadata: `email=${email}`,
    });
  } finally {
    await pool.end();
  }
}

void main().catch((err: unknown) => {
  console.error('[auth:create-admin] gagal:', err);
  process.exit(1);
});
