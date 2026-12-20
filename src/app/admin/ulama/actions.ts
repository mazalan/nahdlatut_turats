'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { ulama, ulamaSanad, ulamaWorks } from '@/db/schema';
import {
  getArabicIndexLetter,
  getLatinIndexLetter,
  inferCenturyFromYear,
  normalizeArabicSearch,
} from '@/lib/arabic';
import { requireMenuPermission, writeAuditLog } from '@/lib/dal/rbac';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';
import { sanitizeRichText } from '@/lib/sanitize';
import { sanadRelationSchema, ulamaSaveSchema, ulamaWorkSaveSchema } from '@/lib/validators/ulama';

export interface UlamaActionResult {
  ok: boolean;
  message: string;
  id?: string;
}

function handleError(err: unknown): UlamaActionResult {
  if (err instanceof UnauthorizedError) {
    return { ok: false, message: 'Sesi tidak valid. Silakan login terlebih dahulu.' };
  }
  if (err instanceof ForbiddenError) {
    return { ok: false, message: err.message };
  }
  return {
    ok: false,
    message: err instanceof Error ? err.message : 'Terjadi kesalahan pada server.',
  };
}

export async function saveUlamaAction(raw: unknown): Promise<UlamaActionResult> {
  try {
    const parsed = ulamaSaveSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data ulama tidak valid.' };
    }

    const isUpdate = Boolean(parsed.data.id);
    const actor = await requireMenuPermission('ulama', isUpdate ? 'update' : 'create');

    const ulamaId = parsed.data.id ?? `ulama-${randomUUID()}`;
    const safeBio = sanitizeRichText(parsed.data.bioHtml);
    const arabicNormalized = parsed.data.arabicName
      ? normalizeArabicSearch(parsed.data.arabicName)
      : null;
    const century = inferCenturyFromYear(parsed.data.deathYear, parsed.data.birthYear);
    const indexLetterLatin = getLatinIndexLetter(parsed.data.fullName);
    const indexLetterArabic = getArabicIndexLetter(parsed.data.arabicName);

    const payload = {
      slug: parsed.data.slug,
      fullName: parsed.data.fullName,
      arabicName: parsed.data.arabicName ?? null,
      arabicNormalized,
      epithet: parsed.data.epithet ?? null,
      birthYear: parsed.data.birthYear ?? null,
      deathYear: parsed.data.deathYear ?? null,
      century,
      hijriSpan: parsed.data.hijriSpan ?? null,
      indexLetterLatin,
      indexLetterArabic,
      pesantrenName: parsed.data.pesantrenName ?? null,
      provinceId: parsed.data.provinceId || null,
      regencyId: parsed.data.regencyId || null,
      districtId: parsed.data.districtId || null,
      villageId: parsed.data.villageId || null,
      primaryFields: parsed.data.primaryFields,
      bioHtml: safeBio,
      portraitKey: parsed.data.portraitKey || null,
      isFeatured: parsed.data.isFeatured,
    };

    if (isUpdate && parsed.data.id) {
      await db
        .update(ulama)
        .set({ ...payload, updatedAt: new Date() })
        .where(eq(ulama.id, parsed.data.id));
    } else {
      await db.insert(ulama).values({ id: ulamaId, ...payload });
    }

    await writeAuditLog({
      actorId: actor.userId,
      action: isUpdate ? 'ulama.updated' : 'ulama.created',
      targetType: 'ulama',
      targetId: ulamaId,
      metadata: parsed.data.fullName,
    });

    revalidatePath('/admin/ulama');
    revalidatePath('/ulama');
    revalidatePath('/ulama/indeks');
    revalidatePath(`/ulama/${parsed.data.slug}`);

    return {
      ok: true,
      id: ulamaId,
      message: isUpdate ? 'Profil ulama berhasil diperbarui.' : 'Tokoh ulama baru ditambahkan.',
    };
  } catch (err: unknown) {
    return handleError(err);
  }
}

export async function deleteUlamaAction(ulamaId: string): Promise<UlamaActionResult> {
  try {
    const actor = await requireMenuPermission('ulama', 'delete');
    const [existing] = await db
      .select({ id: ulama.id, fullName: ulama.fullName, slug: ulama.slug })
      .from(ulama)
      .where(eq(ulama.id, ulamaId))
      .limit(1);

    if (!existing) return { ok: false, message: 'Data ulama tidak ditemukan.' };

    await db.delete(ulama).where(eq(ulama.id, existing.id));
    await writeAuditLog({
      actorId: actor.userId,
      action: 'ulama.deleted',
      targetType: 'ulama',
      targetId: existing.id,
      metadata: existing.fullName,
    });

    revalidatePath('/admin/ulama');
    revalidatePath('/ulama');
    revalidatePath('/ulama/indeks');
    return { ok: true, message: `Tokoh "${existing.fullName}" dihapus.` };
  } catch (err: unknown) {
    return handleError(err);
  }
}

export async function saveUlamaWorkAction(raw: unknown): Promise<UlamaActionResult> {
  try {
    const parsed = ulamaWorkSaveSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data karya tidak valid.' };
    }

    const actor = await requireMenuPermission('ulama', 'update');
    const id = parsed.data.id ?? `work-${randomUUID()}`;
    const arabicNormalized = parsed.data.titleAr
      ? normalizeArabicSearch(parsed.data.titleAr)
      : null;

    const payload = {
      ulamaId: parsed.data.ulamaId,
      titleLatin: parsed.data.titleLatin,
      titleAr: parsed.data.titleAr ?? null,
      arabicNormalized,
      field: parsed.data.field,
      workType: parsed.data.workType,
      yearWritten: parsed.data.yearWritten ?? null,
      publisherInfo: parsed.data.publisherInfo ?? null,
      summary: parsed.data.summary,
    };

    if (parsed.data.id) {
      await db.update(ulamaWorks).set(payload).where(eq(ulamaWorks.id, parsed.data.id));
    } else {
      await db.insert(ulamaWorks).values({ id, ...payload });
    }

    await writeAuditLog({
      actorId: actor.userId,
      action: 'ulama.work_saved',
      targetType: 'ulama_works',
      targetId: id,
      metadata: parsed.data.titleLatin,
    });

    revalidatePath(`/admin/ulama/${parsed.data.ulamaId}`);
    revalidatePath('/ulama/indeks');
    return { ok: true, id, message: `Karya "${parsed.data.titleLatin}" tersimpan.` };
  } catch (err: unknown) {
    return handleError(err);
  }
}

export async function deleteUlamaWorkAction(workId: string, ulamaId: string): Promise<UlamaActionResult> {
  try {
    const actor = await requireMenuPermission('ulama', 'update');
    await db.delete(ulamaWorks).where(eq(ulamaWorks.id, workId));
    await writeAuditLog({
      actorId: actor.userId,
      action: 'ulama.work_deleted',
      targetType: 'ulama_works',
      targetId: workId,
    });
    revalidatePath(`/admin/ulama/${ulamaId}`);
    revalidatePath('/ulama/indeks');
    return { ok: true, message: 'Karya dihapus.' };
  } catch (err: unknown) {
    return handleError(err);
  }
}

export async function addSanadRelationAction(raw: unknown): Promise<UlamaActionResult> {
  try {
    const parsed = sanadRelationSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Relasi sanad tidak valid.' };
    }

    const actor = await requireMenuPermission('ulama', 'update');
    const id = `sanad-${randomUUID()}`;
    await db.insert(ulamaSanad).values({
      id,
      teacherUlamaId: parsed.data.teacherUlamaId,
      studentUlamaId: parsed.data.studentUlamaId,
      sanadField: parsed.data.sanadField,
      sourceNote: parsed.data.sourceNote ?? null,
    });

    await writeAuditLog({
      actorId: actor.userId,
      action: 'ulama.sanad_added',
      targetType: 'ulama_sanad',
      targetId: id,
      metadata: parsed.data.sanadField,
    });

    revalidatePath(`/admin/ulama/${parsed.data.teacherUlamaId}`);
    revalidatePath(`/admin/ulama/${parsed.data.studentUlamaId}`);
    revalidatePath('/peta-sanad');
    return { ok: true, id, message: 'Relasi sanad berhasil ditambahkan.' };
  } catch (err: unknown) {
    return handleError(err);
  }
}

export async function deleteSanadRelationAction(sanadId: string, ulamaId: string): Promise<UlamaActionResult> {
  try {
    const actor = await requireMenuPermission('ulama', 'update');
    await db.delete(ulamaSanad).where(eq(ulamaSanad.id, sanadId));
    await writeAuditLog({
      actorId: actor.userId,
      action: 'ulama.sanad_deleted',
      targetType: 'ulama_sanad',
      targetId: sanadId,
    });
    revalidatePath(`/admin/ulama/${ulamaId}`);
    revalidatePath('/peta-sanad');
    return { ok: true, message: 'Relasi sanad dihapus.' };
  } catch (err: unknown) {
    return handleError(err);
  }
}
