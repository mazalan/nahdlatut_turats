'use server';

import { revalidatePath } from 'next/cache';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { users } from '@/db/schema';
import { getAdminContextOrNull, writeAuditLog } from '@/lib/dal/rbac';

const updateNameSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(120),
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
