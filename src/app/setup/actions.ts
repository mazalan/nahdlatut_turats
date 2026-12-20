'use server';

import { randomUUID } from 'node:crypto';
import { count, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { auditLogs, roles, users } from '@/db/schema';
import { auth } from '@/lib/auth';
import { DEFAULT_ROLES } from '@/lib/data/rbac-defaults';

const setupSchema = z
  .object({
    name: z.string().trim().min(3, 'Nama minimal 3 karakter').max(120),
    email: z.string().trim().email('Format email tidak valid').max(180),
    password: z
      .string()
      .min(10, 'Kata sandi minimal 10 karakter')
      .max(128)
      .regex(/[A-Za-z]/, 'Harus mengandung huruf')
      .regex(/[0-9]/, 'Harus mengandung angka'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Konfirmasi kata sandi tidak cocok.',
    path: ['confirmPassword'],
  });

export interface SetupActionResult {
  ok: boolean;
  message: string;
}

export async function createInitialSuperAdminAction(raw: unknown): Promise<SetupActionResult> {
  const parsed = setupSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? 'Data akun Super Admin tidak valid.',
    };
  }

  try {
    const [existingCount] = await db.select({ total: count() }).from(users);
    if (Number(existingCount?.total ?? 0) > 0) {
      return {
        ok: false,
        message: 'Instalasi sudah selesai. Halaman /setup telah dikunci permanen.',
      };
    }

    // Ensure Super Admin role exists before linking `roleId`
    const superRole = DEFAULT_ROLES.find((r) => r.id === 'role-super-admin');
    if (superRole) {
      await db
        .insert(roles)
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

    const emailNormalized = parsed.data.email.toLowerCase();
    const created = await auth.api.signUpEmail({
      body: {
        name: parsed.data.name,
        email: emailNormalized,
        password: parsed.data.password,
      },
    });

    if (!created?.user?.id) {
      return { ok: false, message: 'Gagal mendaftarkan akun awal melalui Better Auth.' };
    }

    // Double-check count === 1 to guard against concurrent first-run requests (TOCTOU)
    const [afterCount] = await db.select({ total: count() }).from(users);
    if (Number(afterCount?.total ?? 0) !== 1) {
      await db.delete(users).where(eq(users.id, created.user.id));
      return {
        ok: false,
        message: 'Super Admin lain baru saja dibuat. Permintaan dibatalkan demi keamanan.',
      };
    }

    await db
      .update(users)
      .set({
        role: 'super_admin',
        roleId: 'role-super-admin',
        emailVerified: true,
        isActive: true,
        updatedAt: new Date(),
      })
      .where(eq(users.id, created.user.id));

    await db.insert(auditLogs).values({
      id: randomUUID(),
      actorId: created.user.id,
      action: 'auth.initial_super_admin_created',
      targetType: 'users',
      targetId: created.user.id,
      metadata: `Bootstrap pertama selesai untuk ${emailNormalized}`,
    });

    return {
      ok: true,
      message: 'Akun Super Admin pertama berhasil dibuat! Silakan masuk & aktifkan MFA/2FA.',
    };
  } catch (err: unknown) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'Gagal menyiapkan akun awal. Pastikan database aktif dan migrasi selesai.',
    };
  }
}
