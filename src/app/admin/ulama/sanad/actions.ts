'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { ulamaSanad } from '@/db/schema';
import { requireMenuPermission, writeAuditLog } from '@/lib/dal/rbac';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';

const createSanadSchema = z.object({
  teacherUlamaId: z.string().trim().min(1).max(120),
  studentUlamaId: z.string().trim().min(1).max(120),
  sanadField: z.string().trim().min(2).max(80),
  sourceNote: z.string().trim().max(260).optional(),
});

export interface SanadActionResult {
  ok: boolean;
  message: string;
}

export async function createSanadEdgeAction(raw: unknown): Promise<SanadActionResult> {
  try {
    const actor = await requireMenuPermission('ulama', 'create');
    const parsed = createSanadSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data sanad tidak valid.' };
    }

    const { teacherUlamaId, studentUlamaId, sanadField, sourceNote } = parsed.data;
    if (teacherUlamaId === studentUlamaId) {
      return { ok: false, message: 'Guru dan murid tidak boleh tokoh yang sama.' };
    }

    const [dup] = await db
      .select({ id: ulamaSanad.id })
      .from(ulamaSanad)
      .where(
        and(
          eq(ulamaSanad.teacherUlamaId, teacherUlamaId),
          eq(ulamaSanad.studentUlamaId, studentUlamaId),
          eq(ulamaSanad.sanadField, sanadField),
        ),
      )
      .limit(1);

    if (dup) {
      return { ok: false, message: 'Relasi sanad pada bidang tersebut sudah tercatat.' };
    }

    const id = `sanad-${randomUUID()}`;
    await db.insert(ulamaSanad).values({
      id,
      teacherUlamaId,
      studentUlamaId,
      sanadField,
      sourceNote: sourceNote?.trim() || null,
    });

    await writeAuditLog({
      actorId: actor.userId,
      action: 'ulama.sanad_created',
      targetType: 'ulama_sanad',
      targetId: id,
      metadata: `${teacherUlamaId} -> ${studentUlamaId} (${sanadField})`,
    });

    revalidatePath('/admin/ulama/sanad');
    revalidatePath('/peta-sanad');
    return { ok: true, message: 'Mata rantai sanad berhasil ditambahkan.' };
  } catch (err: unknown) {
    if (err instanceof UnauthorizedError || err instanceof ForbiddenError) {
      return { ok: false, message: err.message };
    }
    return { ok: false, message: 'Gagal menyimpan relasi sanad.' };
  }
}

export async function deleteSanadEdgeAction(id: string): Promise<SanadActionResult> {
  try {
    const actor = await requireMenuPermission('ulama', 'delete');
    await db.delete(ulamaSanad).where(eq(ulamaSanad.id, id));

    await writeAuditLog({
      actorId: actor.userId,
      action: 'ulama.sanad_deleted',
      targetType: 'ulama_sanad',
      targetId: id,
      metadata: 'Removed sanad relation',
    });

    revalidatePath('/admin/ulama/sanad');
    revalidatePath('/peta-sanad');
    return { ok: true, message: 'Relasi sanad berhasil dihapus.' };
  } catch (err: unknown) {
    if (err instanceof UnauthorizedError || err instanceof ForbiddenError) {
      return { ok: false, message: err.message };
    }
    return { ok: false, message: 'Gagal menghapus relasi sanad.' };
  }
}
