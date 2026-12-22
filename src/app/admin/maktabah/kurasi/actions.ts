'use server';

import { revalidatePath } from 'next/cache';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { maktabahBooks, maktabahCategories, maktabahCurationSettings } from '@/db/schema';
import { scanWatchlistAgainstBooks } from '@/lib/dal/maktabah-curation';
import { requireMenuPermission, writeAuditLog } from '@/lib/dal/rbac';
import { ForbiddenError, MfaRequiredError, UnauthorizedError } from '@/lib/rbac';

interface ActionResult {
  ok: boolean;
  message: string;
}

function handleErr(err: unknown): ActionResult {
  if (err instanceof UnauthorizedError || err instanceof ForbiddenError || err instanceof MfaRequiredError) {
    return { ok: false, message: err.message };
  }
  console.error('[maktabah-curation]', err);
  return { ok: false, message: 'Operasi kurasi gagal disimpan.' };
}

const settingsSchema = z.object({
  visibilityMode: z.enum(['show_all', 'hide_flagged', 'label_flagged']),
  watchlistKeywords: z.array(z.string().trim().min(2).max(120)).max(200),
});

export async function saveCurationSettingsAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireMenuPermission('maktabah', 'update');
    const parsed = settingsSchema.safeParse(input);
    if (!parsed.success) return { ok: false, message: 'Pengaturan kurasi tidak valid.' };

    await db
      .insert(maktabahCurationSettings)
      .values({
        id: 'default',
        visibilityMode: parsed.data.visibilityMode,
        watchlistKeywords: parsed.data.watchlistKeywords,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: maktabahCurationSettings.id,
        set: {
          visibilityMode: parsed.data.visibilityMode,
          watchlistKeywords: parsed.data.watchlistKeywords,
          updatedAt: new Date(),
        },
      });

    await writeAuditLog({
      actorId: actor.userId,
      action: 'maktabah.curation_settings_updated',
      targetType: 'maktabah_curation_settings',
      targetId: 'default',
      metadata: `mode=${parsed.data.visibilityMode}, keywords=${parsed.data.watchlistKeywords.length}`,
    });

    revalidatePath('/kitab');
    revalidatePath('/admin/maktabah/kurasi');
    return { ok: true, message: 'Pengaturan kurasi & watchlist berhasil disimpan.' };
  } catch (err: unknown) {
    return handleErr(err);
  }
}

export async function runWatchlistScanAction(): Promise<ActionResult> {
  try {
    const actor = await requireMenuPermission('maktabah', 'update');
    const { flaggedCount } = await scanWatchlistAgainstBooks();
    await writeAuditLog({
      actorId: actor.userId,
      action: 'maktabah.watchlist_scanned',
      targetType: 'maktabah_books',
      targetId: 'batch',
      metadata: `flagged=${flaggedCount}`,
    });
    revalidatePath('/kitab');
    revalidatePath('/admin/maktabah/kurasi');
    return {
      ok: true,
      message: `Pemindaian selesai: ${flaggedCount} kitab baru ditandai Perlu Tinjauan.`,
    };
  } catch (err: unknown) {
    return handleErr(err);
  }
}

const bookTagSchema = z.object({
  bookId: z.string().trim().min(1).max(120),
  tag: z.enum(['unreviewed', 'ahlussunnah', 'perlu_tinjauan', 'disembunyikan', 'netral_ilmu']),
  note: z.string().trim().max(300).optional(),
});

export async function updateBookCurationAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireMenuPermission('maktabah', 'update');
    const parsed = bookTagSchema.safeParse(input);
    if (!parsed.success) return { ok: false, message: 'Data status kurasi tidak valid.' };

    await db
      .update(maktabahBooks)
      .set({
        curationTag: parsed.data.tag,
        ...(typeof parsed.data.note === 'string' ? { curationNote: parsed.data.note } : {}),
        isPublished: parsed.data.tag !== 'disembunyikan',
        updatedAt: new Date(),
      })
      .where(eq(maktabahBooks.id, parsed.data.bookId));

    await writeAuditLog({
      actorId: actor.userId,
      action: 'maktabah.book_curation_updated',
      targetType: 'maktabah_books',
      targetId: parsed.data.bookId,
      metadata: `tag=${parsed.data.tag}`,
    });

    revalidatePath('/kitab');
    revalidatePath('/admin/maktabah/kurasi');
    return { ok: true, message: 'Status kurasi kitab diperbarui.' };
  } catch (err: unknown) {
    return handleErr(err);
  }
}

const categoryToggleSchema = z.object({
  categoryId: z.string().trim().min(1).max(80),
  isVisible: z.boolean(),
  nameId: z.string().trim().min(2).max(120).optional(),
  sortOrder: z.coerce.number().int().min(0).max(500).optional(),
});

export async function updateMaktabahCategoryAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireMenuPermission('maktabah', 'update');
    const parsed = categoryToggleSchema.safeParse(input);
    if (!parsed.success) return { ok: false, message: 'Data kategori tidak valid.' };

    await db
      .update(maktabahCategories)
      .set({
        isVisible: parsed.data.isVisible,
        ...(parsed.data.nameId ? { nameId: parsed.data.nameId } : {}),
        ...(typeof parsed.data.sortOrder === 'number' ? { sortOrder: parsed.data.sortOrder } : {}),
      })
      .where(eq(maktabahCategories.id, parsed.data.categoryId));

    await writeAuditLog({
      actorId: actor.userId,
      action: 'maktabah.category_updated',
      targetType: 'maktabah_categories',
      targetId: parsed.data.categoryId,
      metadata: `visible=${String(parsed.data.isVisible)}`,
    });

    revalidatePath('/kitab');
    revalidatePath('/admin/maktabah/kurasi');
    return { ok: true, message: 'Kategori kitab berhasil diperbarui.' };
  } catch (err: unknown) {
    return handleErr(err);
  }
}
