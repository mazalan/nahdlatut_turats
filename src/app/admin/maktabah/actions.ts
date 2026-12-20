'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { maktabahBooks, maktabahCategories, maktabahPages, maktabahSyncJobs } from '@/db/schema';
import { normalizeArabicSearch } from '@/lib/arabic';
import { requireMenuPermission, writeAuditLog } from '@/lib/dal/rbac';
import { MAKTABAH_CATEGORIES } from '@/lib/maktabah/categories';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';
import { slugifyTitle } from '@/lib/validators/cms';

const registerBookSchema = z.object({
  titleLatin: z.string().trim().min(2).max(200),
  titleAr: z.string().trim().min(2).max(200),
  authorNameLatin: z.string().trim().min(2).max(160),
  authorNameAr: z.string().trim().min(2).max(160),
  categoryId: z.string().trim().min(1).max(80),
  shamelaBookId: z.number().int().positive().nullable().optional(),
  turathBookId: z.number().int().positive().nullable().optional(),
  totalPages: z.number().int().min(1).max(50_000).default(1),
  totalVolumes: z.number().int().min(1).max(100).default(1),
  editionInfo: z.string().trim().max(180).optional().nullable(),
});

const curatePageSchema = z.object({
  pageId: z.string().trim().min(1).max(120),
  matanAr: z.string().max(30_000).nullable().optional(),
  syarahAr: z.string().min(1).max(80_000),
  footnotesAr: z.string().max(40_000).nullable().optional(),
  bodyDiacritizedAr: z.string().max(100_000).nullable().optional(),
});

export interface MaktabahActionResult {
  ok: boolean;
  message: string;
}

function handleError(err: unknown): MaktabahActionResult {
  if (err instanceof UnauthorizedError) {
    return { ok: false, message: 'Sesi tidak valid.' };
  }
  if (err instanceof ForbiddenError) {
    return { ok: false, message: err.message };
  }
  return {
    ok: false,
    message: err instanceof Error ? err.message : 'Terjadi kesalahan pada server.',
  };
}

export async function seedMaktabahCategoriesAction(): Promise<MaktabahActionResult> {
  try {
    const actor = await requireMenuPermission('maktabah', 'create');
    for (const c of MAKTABAH_CATEGORIES) {
      await db
        .insert(maktabahCategories)
        .values({
          id: c.id,
          shamelaCategoryId: c.shamelaCategoryId,
          nameAr: c.nameAr,
          nameId: c.nameId,
          slug: c.slug,
          coverTheme: c.coverTheme,
          sortOrder: c.sortOrder,
        })
        .onConflictDoNothing();
    }
    await writeAuditLog({
      actorId: actor.userId,
      action: 'maktabah.categories_seeded',
      targetType: 'maktabah_categories',
      metadata: '40 kategori disiplin ilmu',
    });
    revalidatePath('/admin/maktabah');
    revalidatePath('/kitab');
    return { ok: true, message: '40 kategori disiplin ilmu berhasil diinisialisasi.' };
  } catch (err: unknown) {
    return handleError(err);
  }
}

export async function registerMaktabahBookAction(raw: unknown): Promise<MaktabahActionResult> {
  try {
    const actor = await requireMenuPermission('maktabah', 'create');
    const parsed = registerBookSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data kitab tidak valid.' };
    }

    const id = `book-${randomUUID()}`;
    const slug = slugifyTitle(parsed.data.titleLatin);
    await db.insert(maktabahBooks).values({
      id,
      slug,
      shamelaBookId: parsed.data.shamelaBookId ?? null,
      turathBookId: parsed.data.turathBookId ?? null,
      categoryId: parsed.data.categoryId,
      titleAr: parsed.data.titleAr,
      titleLatin: parsed.data.titleLatin,
      arabicNormalized: normalizeArabicSearch(parsed.data.titleAr),
      authorNameAr: parsed.data.authorNameAr,
      authorNameLatin: parsed.data.authorNameLatin,
      editionInfo: parsed.data.editionInfo ?? null,
      totalPages: parsed.data.totalPages,
      totalVolumes: parsed.data.totalVolumes,
      syncStatus: 'partial',
      isPublished: true,
    });

    await writeAuditLog({
      actorId: actor.userId,
      action: 'maktabah.book_registered',
      targetType: 'maktabah_books',
      targetId: id,
      metadata: parsed.data.titleLatin,
    });

    revalidatePath('/admin/maktabah');
    revalidatePath('/kitab');
    return { ok: true, message: `Kitab "${parsed.data.titleLatin}" terdaftar (siap read-through).` };
  } catch (err: unknown) {
    return handleError(err);
  }
}

export async function curateMaktabahPageAction(raw: unknown): Promise<MaktabahActionResult> {
  try {
    const actor = await requireMenuPermission('maktabah', 'verify');
    const parsed = curatePageSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data tashih tidak valid.' };
    }

    await db
      .update(maktabahPages)
      .set({
        matanAr: parsed.data.matanAr ?? null,
        syarahAr: parsed.data.syarahAr,
        footnotesAr: parsed.data.footnotesAr ?? null,
        bodyDiacritizedAr: parsed.data.bodyDiacritizedAr ?? null,
        bodyNormalizedAr: normalizeArabicSearch(parsed.data.syarahAr),
        isCuratedLocal: true,
        verifiedBy: actor.userId,
        updatedAt: new Date(),
      })
      .where(eq(maktabahPages.id, parsed.data.pageId));

    await writeAuditLog({
      actorId: actor.userId,
      action: 'maktabah.page_curated',
      targetType: 'maktabah_pages',
      targetId: parsed.data.pageId,
      metadata: 'isCuratedLocal=true',
    });

    revalidatePath('/admin/maktabah');
    return { ok: true, message: 'Hasil pentashihan terkunci lokal (aman dari overwrite sync).' };
  } catch (err: unknown) {
    return handleError(err);
  }
}

export async function queueBookSyncJobAction(bookId: string): Promise<MaktabahActionResult> {
  try {
    const actor = await requireMenuPermission('maktabah', 'create');
    const [book] = await db
      .select({
        id: maktabahBooks.id,
        titleLatin: maktabahBooks.titleLatin,
        shamelaBookId: maktabahBooks.shamelaBookId,
        totalPages: maktabahBooks.totalPages,
      })
      .from(maktabahBooks)
      .where(eq(maktabahBooks.id, bookId))
      .limit(1);

    if (!book) return { ok: false, message: 'Kitab tidak ditemukan.' };
    if (!book.shamelaBookId) {
      return { ok: false, message: 'Kitab lokal ini tidak memerlukan sync eksternal.' };
    }

    const jobId = `sync-${randomUUID()}`;
    await db.insert(maktabahSyncJobs).values({
      id: jobId,
      bookId: book.id,
      status: 'queued',
      syncedPages: 0,
      totalPages: book.totalPages,
      createdBy: actor.userId,
    });

    await db
      .update(maktabahBooks)
      .set({ syncStatus: 'syncing', updatedAt: new Date() })
      .where(eq(maktabahBooks.id, book.id));

    await writeAuditLog({
      actorId: actor.userId,
      action: 'maktabah.sync_queued',
      targetType: 'maktabah_sync_jobs',
      targetId: jobId,
      metadata: book.titleLatin,
    });

    revalidatePath('/admin/maktabah');
    return {
      ok: true,
      message: `Antrean sync "${book.titleLatin}" dibuat. Jalankan: bun run maktabah:harvest`,
    };
  } catch (err: unknown) {
    return handleError(err);
  }
}
