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
  manuscripts,
} from '@/db/schema';
import { normalizeArabicSearch } from '@/lib/arabic';
import { recalculateProjectCounters } from '@/lib/dal/digitization';
import { requireMenuPermission, writeAuditLog } from '@/lib/dal/rbac';
import { cancelOcrJobs, deletePhysicalScanFile } from '@/lib/digitization/ocr-queue';
import { MAKTABAH_CATEGORIES } from '@/lib/maktabah/categories';
import { toArabicIndicNumber } from '@/lib/maktabah/parser';
import { assignTocParents } from '@/lib/maktabah/toc-tree';
import { slugifyTitle } from '@/lib/validators/cms';
import {
  digitizationCodicologyUpdateSchema,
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
        ...(parsed.data.unifiedTextAr !== undefined
          ? { unifiedTextAr: parsed.data.unifiedTextAr?.trim() || null }
          : {}),
        ...(parsed.data.catchwordAr !== undefined
          ? { catchwordAr: parsed.data.catchwordAr?.trim() || null }
          : {}),
        ...(parsed.data.apparatusNotes !== undefined
          ? { apparatusNotes: parsed.data.apparatusNotes }
          : {}),
        ...(parsed.data.regionAnnotations !== undefined
          ? { regionAnnotations: parsed.data.regionAnnotations }
          : {}),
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

export async function deleteDigitizationPageAction(
  pageId: string,
): Promise<DigitizeActionResult> {
  try {
    const actor = await requireMenuPermission('digitize', 'delete');
    const [page] = await db
      .select({
        id: digitizationPages.id,
        projectId: digitizationPages.projectId,
        pageNumber: digitizationPages.pageNumber,
        imageR2Key: digitizationPages.imageR2Key,
      })
      .from(digitizationPages)
      .where(eq(digitizationPages.id, pageId))
      .limit(1);

    if (!page) {
      return { ok: false, message: 'Halaman scan tidak ditemukan.' };
    }

    // Abort OCR if this page is currently processing or queued
    await cancelOcrJobs({ projectId: page.projectId, pageId: page.id });

    // Remove physical scan file from Local Storage or Cloudflare R2
    try {
      await deletePhysicalScanFile(page.imageR2Key);
    } catch {
      // Proceed with DB deletion even if physical file was already removed externally
    }

    await db.delete(digitizationPages).where(eq(digitizationPages.id, page.id));
    await recalculateProjectCounters(page.projectId);

    await writeAuditLog({
      actorId: actor.userId,
      action: 'digitize.page_deleted',
      targetType: 'digitization_pages',
      targetId: page.id,
      metadata: `project=${page.projectId}, page=${page.pageNumber}, key=${page.imageR2Key}`,
    });

    revalidatePath(`/admin/digitize/${page.projectId}`);
    revalidatePath('/admin/digitize');
    return {
      ok: true,
      message: `Halaman ${page.pageNumber} beserta file scan-nya berhasil dihapus.`,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal menghapus halaman scan.',
    };
  }
}

export async function deleteAllDigitizationPagesAction(
  projectId: string,
): Promise<DigitizeActionResult> {
  try {
    const actor = await requireMenuPermission('digitize', 'delete');
    await cancelOcrJobs({ projectId });

    const existingPages = await db
      .select({ id: digitizationPages.id, imageR2Key: digitizationPages.imageR2Key })
      .from(digitizationPages)
      .where(eq(digitizationPages.projectId, projectId));

    if (existingPages.length === 0) {
      return { ok: false, message: 'Tidak ada halaman scan untuk dihapus.' };
    }

    await Promise.allSettled(
      existingPages.map((p) => deletePhysicalScanFile(p.imageR2Key)),
    );

    await db.delete(digitizationPages).where(eq(digitizationPages.projectId, projectId));
    await recalculateProjectCounters(projectId);

    await writeAuditLog({
      actorId: actor.userId,
      action: 'digitize.pages_cleared',
      targetType: 'digitization_projects',
      targetId: projectId,
      metadata: `deletedPages=${existingPages.length}`,
    });

    revalidatePath(`/admin/digitize/${projectId}`);
    revalidatePath('/admin/digitize');
    return {
      ok: true,
      message: `${existingPages.length} halaman beserta seluruh file scan berhasil dihapus.`,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal membersihkan halaman scan proyek.',
    };
  }
}

export async function deleteDigitizationProjectAction(
  projectId: string,
): Promise<DigitizeActionResult> {
  try {
    const actor = await requireMenuPermission('digitize', 'delete');
    await cancelOcrJobs({ projectId });

    const projectPages = await db
      .select({ imageR2Key: digitizationPages.imageR2Key })
      .from(digitizationPages)
      .where(eq(digitizationPages.projectId, projectId));

    await Promise.allSettled(
      projectPages.map((p) => deletePhysicalScanFile(p.imageR2Key)),
    );

    await db.delete(digitizationProjects).where(eq(digitizationProjects.id, projectId));
    await writeAuditLog({
      actorId: actor.userId,
      action: 'digitize.project_deleted',
      targetType: 'digitization_projects',
      targetId: projectId,
      metadata: `Deleted project and ${projectPages.length} uploaded scan files`,
    });
    revalidatePath('/admin/digitize');
    return { ok: true, message: 'Proyek digitalisasi dan file scan terkait dihapus.' };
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
        unifiedTextAr: digitizationPages.unifiedTextAr,
        footnotesAr: digitizationPages.footnotesAr,
        apparatusNotes: digitizationPages.apparatusNotes,
        status: digitizationPages.status,
      })
      .from(digitizationPages)
      .where(eq(digitizationPages.projectId, project.id))
      .orderBy(asc(digitizationPages.pageNumber));

    const publishablePages = pages.filter(
      (p) =>
        (p.unifiedTextAr && p.unifiedTextAr.trim().length > 0) ||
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
          const baseText = p.syarahAr?.trim() || p.unifiedTextAr?.trim() || '';
          const composedSyarah = p.headingAr
            ? `﴿ ${p.headingAr} ﴾\n\n${baseText}`.trim()
            : baseText;
          const appNotes = Array.isArray(p.apparatusNotes) ? p.apparatusNotes : [];
          const apparatusLines = appNotes.map((n, idx) => {
            const num = toArabicIndicNumber(idx + 1);
            const anchor = n.anchorText ? `«${n.anchorText}»: ` : '';
            const cit = n.sourceCitation ? ` (${n.sourceCitation})` : '';
            return `(${num}) ${anchor}${n.noteAr}${cit}`;
          });
          const mergedFootnotes = [p.footnotesAr?.trim(), ...apparatusLines]
            .filter(Boolean)
            .join('\n') || null;
          const rawCombined = [p.matanAr, composedSyarah, mergedFootnotes]
            .filter(Boolean)
            .join('\n\n');
          return {
            id: `mpage-${randomUUID()}`,
            bookId,
            volumeNumber: 1,
            pageNumber: p.pageNumber,
            bodyRawAr: rawCombined || composedSyarah,
            matanAr: p.matanAr,
            syarahAr: composedSyarah,
            footnotesAr: mergedFootnotes,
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
    revalidatePath('/kitab-nusantara');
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

export async function saveDigitizationCodicologyAction(
  raw: unknown,
): Promise<DigitizeActionResult> {
  try {
    const actor = await requireMenuPermission('digitize', 'update');
    const parsed = digitizationCodicologyUpdateSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues[0]?.message ?? 'Data kodikologi tidak valid.',
      };
    }

    const d = parsed.data;
    if (d.categoryId) {
      const catSeed = MAKTABAH_CATEGORIES.find((c) => c.id === d.categoryId);
      if (catSeed) {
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
      }
    }

    await db
      .update(digitizationProjects)
      .set({
        ...(d.categoryId ? { categoryId: d.categoryId } : {}),
        ...(d.editionInfo !== undefined ? { editionInfo: d.editionInfo?.trim() || null } : {}),
        codicologyJson: d.codicology,
        ...(d.witnesses !== undefined ? { witnessesJson: d.witnesses } : {}),
        updatedAt: new Date(),
      })
      .where(eq(digitizationProjects.id, d.projectId));

    await writeAuditLog({
      actorId: actor.userId,
      action: 'digitize.codicology_updated',
      targetType: 'digitization_projects',
      targetId: d.projectId,
      metadata: `siglum=${d.codicology.siglum ?? '-'}, category=${d.categoryId ?? 'unchanged'}`,
    });

    revalidatePath(`/admin/digitize/${d.projectId}`);
    return { ok: true, message: 'Lembar kodikologi & pengaturan proyek tersimpan.' };
  } catch (err: unknown) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal menyimpan lembar kodikologi.',
    };
  }
}

export async function syncCodicologyToInventoryAction(
  projectId: string,
): Promise<DigitizeActionResult> {
  try {
    const actor = await requireMenuPermission('digitize', 'publish');
    const [proj] = await db
      .select()
      .from(digitizationProjects)
      .where(eq(digitizationProjects.id, projectId))
      .limit(1);

    if (!proj) return { ok: false, message: 'Proyek tidak ditemukan.' };

    const c = proj.codicologyJson ?? {};
    const code = (c.siglum?.trim() || `NT-DIG-${proj.id.slice(-6).toUpperCase()}`).slice(0, 60);
    const slug = `${slugifyTitle(proj.titleLatin) || 'manuskrip'}-${proj.id.slice(-6)}`;
    const colophonParts = [c.colophonScribe, c.colophonDate, c.colophonPlace].filter(Boolean);

    await db
      .insert(manuscripts)
      .values({
        id: `ms-dig-${proj.id.slice(-10)}`,
        inventoryCode: code,
        slug,
        title: proj.titleLatin,
        arabicTitle: proj.titleAr,
        collectionOwner: c.repository?.trim() || 'Koleksi Digitalisasi Nahdlatut Turats',
        scriptType: proj.scriptType,
        material: [c.material, c.watermark ? `Watermark: ${c.watermark}` : '']
          .filter(Boolean)
          .join(' · ') || 'Kertas Naskah',
        dimensions: c.dimensionsCm?.trim() || null,
        inkNotes: [c.inkColors, c.scriptStyle].filter(Boolean).join(' · ') || null,
        colophon: colophonParts.length > 0 ? colophonParts.join(' · ') : null,
        physicalCondition: c.condition?.trim() || 'Terarsip & Digital',
        status: 'digital',
        accessLevel: 'public',
        totalPages: proj.totalPages,
      })
      .onConflictDoUpdate({
        target: manuscripts.inventoryCode,
        set: {
          title: proj.titleLatin,
          arabicTitle: proj.titleAr,
          collectionOwner: c.repository?.trim() || 'Koleksi Digitalisasi Nahdlatut Turats',
          material:
            [c.material, c.watermark ? `Watermark: ${c.watermark}` : '']
              .filter(Boolean)
              .join(' · ') || 'Kertas Naskah',
          dimensions: c.dimensionsCm?.trim() || null,
          inkNotes: [c.inkColors, c.scriptStyle].filter(Boolean).join(' · ') || null,
          colophon: colophonParts.length > 0 ? colophonParts.join(' · ') : null,
          physicalCondition: c.condition?.trim() || 'Terarsip & Digital',
          totalPages: proj.totalPages,
          updatedAt: new Date(),
        },
      });

    await writeAuditLog({
      actorId: actor.userId,
      action: 'digitize.synced_to_inventory',
      targetType: 'manuscripts',
      targetId: code,
      metadata: `projectId=${proj.id}`,
    });

    revalidatePath('/inventaris');
    revalidatePath('/admin/inventaris');
    return {
      ok: true,
      message: `Data kodikologi (${code}) berhasil disinkronkan ke Inventaris Turats.`,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal menyinkronkan ke Inventaris.',
    };
  }
}
