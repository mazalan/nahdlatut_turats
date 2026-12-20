'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import {
  digitizationPages,
  digitizationProjects,
  maktabahBooks,
  maktabahCategories,
  maktabahPages,
  maktabahToc,
} from '@/db/schema';
import { normalizeArabicSearch } from '@/lib/arabic';
import { recalculateProjectCounters } from '@/lib/dal/digitization';
import { requireMenuPermission, writeAuditLog } from '@/lib/dal/rbac';
import { MAKTABAH_CATEGORIES } from '@/lib/maktabah/categories';
import { assignTocParents } from '@/lib/maktabah/toc-tree';
import { slugifyTitle } from '@/lib/validators/cms';
import {
  digitizationPageUpdateSchema,
  digitizationProjectCreateSchema,
} from '@/lib/validators/digitization';

export interface DigitizeActionResult {
  ok: boolean;
  message: string;
  projectId?: string;
  slug?: string;
}

export async function createDigitizationProjectAction(
  raw: unknown,
): Promise<DigitizeActionResult> {
  try {
    const actor = await requireMenuPermission('digitize', 'create');
    const parsed = digitizationProjectCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues[0]?.message ?? 'Data proyek digitalisasi tidak valid.',
      };
    }

    // Ensure target category exists in PostgreSQL (seed on demand from canonical 40 list).
    const catSeed = MAKTABAH_CATEGORIES.find((c) => c.id === parsed.data.categoryId);
    if (!catSeed) {
      return { ok: false, message: 'Kategori disiplin ilmu tidak dikenali.' };
    }

    await db
      .insert(maktabahCategories)
      .values({
        id: catSeed.id,
        shamelaCategoryId: catSeed.shamelaCategoryId,
        nameAr: catSeed.nameAr,
        nameId: catSeed.nameId,
        slug: catSeed.slug,
        coverTheme: catSeed.coverTheme,
        sortOrder: catSeed.sortOrder,
      })
      .onConflictDoNothing();

    const projectId = `dproj-${randomUUID()}`;
    await db.insert(digitizationProjects).values({
      id: projectId,
      titleAr: parsed.data.titleAr,
      titleLatin: parsed.data.titleLatin,
      authorNameAr: parsed.data.authorNameAr,
      authorNameLatin: parsed.data.authorNameLatin,
      categoryId: catSeed.id,
      scriptType: parsed.data.scriptType,
      editionInfo: parsed.data.editionInfo?.trim() || null,
      status: 'draft',
      createdBy: actor.userId,
    });

    await writeAuditLog({
      actorId: actor.userId,
      action: 'digitize.project_created',
      targetType: 'digitization_projects',
      targetId: projectId,
      metadata: `${parsed.data.titleLatin} (${parsed.data.scriptType})`,
    });

    revalidatePath('/admin/digitize');
    return { ok: true, message: 'Proyek digitalisasi dibuat.', projectId };
  } catch (err: unknown) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal membuat proyek digitalisasi.',
    };
  }
}

export async function saveDigitizationPageAction(raw: unknown): Promise<DigitizeActionResult> {
  try {
    const actor = await requireMenuPermission('digitize', 'update');
    const parsed = digitizationPageUpdateSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues[0]?.message ?? 'Data pentashihan halaman tidak valid.',
      };
    }

    const [existing] = await db
      .select({ id: digitizationPages.id, projectId: digitizationPages.projectId })
      .from(digitizationPages)
      .where(eq(digitizationPages.id, parsed.data.pageId))
      .limit(1);

    if (!existing) {
      return { ok: false, message: 'Halaman scan tidak ditemukan.' };
    }

    await db
      .update(digitizationPages)
      .set({
        headingAr: parsed.data.headingAr?.trim() || null,
        matanAr: parsed.data.matanAr?.trim() || null,
        syarahAr: parsed.data.syarahAr?.trim() || null,
        footnotesAr: parsed.data.footnotesAr?.trim() || null,
        uncertainWords: parsed.data.uncertainWords,
        status: parsed.data.status,
        errorMessage: null,
        reviewedBy: parsed.data.status === 'reviewed' ? actor.userId : null,
        updatedAt: new Date(),
      })
      .where(eq(digitizationPages.id, existing.id));

    await recalculateProjectCounters(existing.projectId);

    if (parsed.data.status === 'reviewed') {
      await writeAuditLog({
        actorId: actor.userId,
        action: 'digitize.page_reviewed',
        targetType: 'digitization_pages',
        targetId: existing.id,
        metadata: `projectId=${existing.projectId}`,
      });
    }

    revalidatePath(`/admin/digitize/${existing.projectId}`);
    return {
      ok: true,
      message:
        parsed.data.status === 'reviewed'
          ? 'Halaman ditandai tersahihkan.'
          : 'Draf pentashihan disimpan.',
    };
  } catch (err: unknown) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal menyimpan perubahan halaman.',
    };
  }
}

export async function deleteDigitizationProjectAction(
  projectId: string,
): Promise<DigitizeActionResult> {
  try {
    const actor = await requireMenuPermission('digitize', 'delete');
    await db.delete(digitizationProjects).where(eq(digitizationProjects.id, projectId));
    await writeAuditLog({
      actorId: actor.userId,
      action: 'digitize.project_deleted',
      targetType: 'digitization_projects',
      targetId: projectId,
      metadata: 'Deleted project and queued pages',
    });
    revalidatePath('/admin/digitize');
    return { ok: true, message: 'Proyek digitalisasi dihapus.' };
  } catch (err: unknown) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal menghapus proyek.',
    };
  }
}

export async function publishDigitizationProjectAction(
  projectId: string,
): Promise<DigitizeActionResult> {
  try {
    const actor = await requireMenuPermission('digitize', 'publish');

    const [project] = await db
      .select({
        id: digitizationProjects.id,
        titleAr: digitizationProjects.titleAr,
        titleLatin: digitizationProjects.titleLatin,
        authorNameAr: digitizationProjects.authorNameAr,
        authorNameLatin: digitizationProjects.authorNameLatin,
        categoryId: digitizationProjects.categoryId,
        editionInfo: digitizationProjects.editionInfo,
        publishedBookId: digitizationProjects.publishedBookId,
      })
      .from(digitizationProjects)
      .where(eq(digitizationProjects.id, projectId))
      .limit(1);

    if (!project) {
      return { ok: false, message: 'Proyek digitalisasi tidak ditemukan.' };
    }

    const pages = await db
      .select({
        pageNumber: digitizationPages.pageNumber,
        headingAr: digitizationPages.headingAr,
        matanAr: digitizationPages.matanAr,
        syarahAr: digitizationPages.syarahAr,
        footnotesAr: digitizationPages.footnotesAr,
        status: digitizationPages.status,
      })
      .from(digitizationPages)
      .where(eq(digitizationPages.projectId, project.id))
      .orderBy(asc(digitizationPages.pageNumber));

    const publishablePages = pages.filter(
      (p) =>
        (p.syarahAr && p.syarahAr.trim().length > 0) ||
        (p.matanAr && p.matanAr.trim().length > 0) ||
        (p.headingAr && p.headingAr.trim().length > 0),
    );

    if (publishablePages.length === 0) {
      return {
        ok: false,
        message: 'Belum ada halaman yang memiliki teks hasil OCR/pentashihan untuk diterbitkan.',
      };
    }

    const result = await db.transaction(async (tx) => {
      let bookId = project.publishedBookId;
      let slug = '';

      if (bookId) {
        const [existingBook] = await tx
          .select({ id: maktabahBooks.id, slug: maktabahBooks.slug })
          .from(maktabahBooks)
          .where(eq(maktabahBooks.id, bookId))
          .limit(1);
        if (existingBook) {
          slug = existingBook.slug;
          await tx
            .update(maktabahBooks)
            .set({
              titleAr: project.titleAr,
              titleLatin: project.titleLatin,
              arabicNormalized: normalizeArabicSearch(project.titleAr),
              authorNameAr: project.authorNameAr,
              authorNameLatin: project.authorNameLatin,
              categoryId: project.categoryId,
              editionInfo: project.editionInfo,
              totalPages: publishablePages.length,
              syncStatus: 'complete',
              isCuratedLocal: true,
              isPublished: true,
              updatedAt: new Date(),
            })
            .where(eq(maktabahBooks.id, bookId));
        } else {
          bookId = null;
        }
      }

      if (!bookId) {
        bookId = `book-${randomUUID()}`;
        const baseSlug = slugifyTitle(project.titleLatin) || 'kitab-digital';
        slug = `${baseSlug}-${project.id.slice(-6)}`;
        await tx.insert(maktabahBooks).values({
          id: bookId,
          slug,
          shamelaBookId: null,
          turathBookId: null,
          categoryId: project.categoryId,
          titleAr: project.titleAr,
          titleLatin: project.titleLatin,
          arabicNormalized: normalizeArabicSearch(project.titleAr),
          authorNameAr: project.authorNameAr,
          authorNameLatin: project.authorNameLatin,
          editionInfo: project.editionInfo ?? 'Digitalisasi Mandiri Nahdlatut Turats',
          totalPages: publishablePages.length,
          totalVolumes: 1,
          syncStatus: 'complete',
          isCuratedLocal: true,
          isPublished: true,
        });
      }

      // Rebuild pages & TOC cleanly inside the same transaction
      await tx.delete(maktabahPages).where(eq(maktabahPages.bookId, bookId));
      await tx.delete(maktabahToc).where(eq(maktabahToc.bookId, bookId));

      await tx.insert(maktabahPages).values(
        publishablePages.map((p) => {
          const composedSyarah = p.headingAr
            ? `﴿ ${p.headingAr} ﴾\n\n${p.syarahAr ?? ''}`.trim()
            : (p.syarahAr ?? '');
          const rawCombined = [p.matanAr, composedSyarah, p.footnotesAr].filter(Boolean).join('\n\n');
          return {
            id: `mpage-${randomUUID()}`,
            bookId,
            volumeNumber: 1,
            pageNumber: p.pageNumber,
            bodyRawAr: rawCombined || composedSyarah,
            matanAr: p.matanAr,
            syarahAr: composedSyarah,
            footnotesAr: p.footnotesAr,
            bodyNormalizedAr: normalizeArabicSearch(rawCombined || composedSyarah),
            isCuratedLocal: true,
            verifiedBy: actor.userId,
          };
        }),
      );

      const tocEntries = publishablePages.filter((p) => p.headingAr && p.headingAr.trim().length > 0);
      if (tocEntries.length > 0) {
        const hierarchicalToc = assignTocParents(
          tocEntries.map((p) => ({
            id: `toc-${randomUUID()}`,
            titleAr: (p.headingAr ?? '').trim(),
            level: /^(كتاب|مقدمة|المقدمة|خاتمة)/.test((p.headingAr ?? '').trim()) ? 1 : 2,
            pageNumber: p.pageNumber,
            volumeNumber: 1,
          })),
        );
        await tx.insert(maktabahToc).values(
          hierarchicalToc.map((t, idx) => ({
            id: t.id,
            bookId,
            parentId: t.parentId,
            level: t.level,
            titleAr: t.titleAr,
            pageNumber: t.pageNumber,
            volumeNumber: t.volumeNumber,
            sortOrder: idx + 1,
          })),
        );
      }

      await tx
        .update(digitizationProjects)
        .set({
          publishedBookId: bookId,
          status: 'published',
          updatedAt: new Date(),
        })
        .where(eq(digitizationProjects.id, project.id));

      return { bookId, slug };
    });

    await writeAuditLog({
      actorId: actor.userId,
      action: 'digitize.project_published',
      targetType: 'maktabah_books',
      targetId: result.bookId,
      metadata: `slug=${result.slug}, pages=${publishablePages.length}`,
    });

    revalidatePath('/kitab');
    revalidatePath(`/kitab/${result.slug}`);
    revalidatePath('/admin/maktabah');
    revalidatePath(`/admin/digitize/${project.id}`);

    return {
      ok: true,
      message: `Kitab berhasil diterbitkan ke Maktabah (${publishablePages.length} halaman).`,
      slug: result.slug,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal menerbitkan kitab ke Maktabah.',
    };
  }
}
