'use server';

import { revalidatePath } from 'next/cache';
import { and, eq, ne } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { users } from '@/db/schema';
import { getAdminContextOrNull, writeAuditLog } from '@/lib/dal/rbac';
import { slugifyAuthorName } from '@/lib/editorial/toc';

const updateNameSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(120),
});

const optionalUrlSchema = z
  .string()
  .trim()
  .max(300)
  .refine(
    (v) => v === '' || v.startsWith('https://') || v.startsWith('http://'),
    'URL harus diawali https:// atau http://',
  );

const updateAuthorDossierSchema = z.object({
  username: z
    .string()
    .trim()
    .min(2, 'Username minimal 2 karakter')
    .max(64)
    .regex(/^[a-z0-9-]+$/, 'Username hanya huruf kecil, angka, dan tanda hubung (-)'),
  titleRole: z.string().trim().max(140),
  institution: z.string().trim().max(160),
  bio: z.string().trim().max(1200),
  avatarKey: z.string().trim().max(400),
  expertise: z.array(z.string().trim().min(1).max(60)).max(12),
  socialLinks: z.object({
    website: optionalUrlSchema.optional(),
    scholar: optionalUrlSchema.optional(),
    orcid: optionalUrlSchema.optional(),
    twitter: optionalUrlSchema.optional(),
    instagram: optionalUrlSchema.optional(),
    youtube: optionalUrlSchema.optional(),
  }),
});

export interface ProfileActionResult {
  ok: boolean;
  message: string;
}

export async function updateOwnProfileNameAction(raw: unknown): Promise<ProfileActionResult> {
  const ctx = await getAdminContextOrNull();
  if (!ctx) {
    return { ok: false, message: 'Sesi tidak valid. Silakan masuk kembali.' };
  }

  const parsed = updateNameSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? 'Nama profil tidak valid.',
    };
  }

  await db
    .update(users)
    .set({ name: parsed.data.name, updatedAt: new Date() })
    .where(eq(users.id, ctx.userId));

  await writeAuditLog({
    actorId: ctx.userId,
    action: 'profile.name_updated',
    targetType: 'users',
    targetId: ctx.userId,
    metadata: `Updated display name to "${parsed.data.name}"`,
  });

  revalidatePath('/admin/profile');
  revalidatePath('/admin');
  return { ok: true, message: 'Nama profil berhasil diperbarui.' };
}

export async function updateOwnAuthorDossierAction(raw: unknown): Promise<ProfileActionResult> {
  const ctx = await getAdminContextOrNull();
  if (!ctx) {
    return { ok: false, message: 'Sesi tidak valid. Silakan masuk kembali.' };
  }

  const parsed = updateAuthorDossierSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? 'Data profil penulis tidak valid.',
    };
  }

  const cleanUsername = slugifyAuthorName(parsed.data.username);

  const [conflict] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.username, cleanUsername), ne(users.id, ctx.userId)))
    .limit(1);

  if (conflict) {
    return { ok: false, message: `Username "${cleanUsername}" sudah digunakan akun lain.` };
  }

  const cleanSocial: Record<string, string> = {};
  for (const [k, v] of Object.entries(parsed.data.socialLinks)) {
    if (v && v.trim()) cleanSocial[k] = v.trim();
  }

  await db
    .update(users)
    .set({
      username: cleanUsername,
      titleRole: parsed.data.titleRole,
      institution: parsed.data.institution,
      bio: parsed.data.bio,
      avatarKey: parsed.data.avatarKey || null,
      expertise: parsed.data.expertise,
      socialLinks: cleanSocial,
      updatedAt: new Date(),
    })
    .where(eq(users.id, ctx.userId));

  await writeAuditLog({
    actorId: ctx.userId,
    action: 'profile.author_dossier_updated',
    targetType: 'users',
    targetId: ctx.userId,
    metadata: `Updated author dossier /penulis/${cleanUsername}`,
  });

  revalidatePath('/admin/profile');
  revalidatePath(`/penulis/${cleanUsername}`);
  return { ok: true, message: 'Profil publik penulis berhasil disimpan.' };
}
