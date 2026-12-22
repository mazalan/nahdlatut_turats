import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { eq, or } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { maktabahBooks, maktabahCategories, maktabahToc } from '@/db/schema';
import { normalizeArabicSearch } from '@/lib/arabic';
import { MAKTABAH_CATEGORIES } from '@/lib/maktabah/categories';
import { extractShortEdition } from '@/lib/maktabah/info-parser';
import { verifyImportAgainstUpstream } from '@/lib/maktabah/import-verification';
import {
  discoverTurathBooks,
  fetchTurathBookMetadata,
  searchShamelaBooks,
  type TurathBookMetadata,
} from '@/lib/maktabah/mcp-client';
import { assignTocParents } from '@/lib/maktabah/toc-tree';
import { enforceRateLimit } from '@/lib/security/request-limit';

const importBookSchema = z.object({
  titleAr: z.string().trim().min(2).max(220),
  authorNameAr: z.string().trim().min(2).max(180),
  shamelaBookId: z.number().int().positive().nullable().optional(),
  turathBookId: z.number().int().positive().nullable().optional(),
  shamelaCategoryId: z.number().int().min(1).max(40).nullable().optional(),
  totalPages: z.number().int().min(1).max(50_000).optional(),
});

export async function POST(request: Request): Promise<NextResponse> {
  const limited = await enforceRateLimit(request, 'maktabahImport');
  if (limited) return limited;

  try {
    const body: unknown = await request.json();
    const parsed = importBookSchema.safeParse(body);
    if (!parsed.success || (!parsed.data.shamelaBookId && !parsed.data.turathBookId)) {
      return NextResponse.json(
        { error: 'Data kitab tidak valid atau ID sumber tidak tersedia.' },
        { status: 400 },
      );
    }

    // 1. Check if book already registered locally.
    const conditions = [];
    if (parsed.data.shamelaBookId) {
      conditions.push(eq(maktabahBooks.shamelaBookId, parsed.data.shamelaBookId));
    }
    if (parsed.data.turathBookId) {
      conditions.push(eq(maktabahBooks.turathBookId, parsed.data.turathBookId));
    }

    if (conditions.length > 0) {
      const [existing] = await db
        .select({ id: maktabahBooks.id, slug: maktabahBooks.slug })
        .from(maktabahBooks)
        .where(conditions.length === 1 ? conditions[0] : or(...conditions))
        .limit(1);

      if (existing) {
        return NextResponse.json({ bookId: existing.id, slug: existing.slug, reused: true });
      }
    }

    // 2. Never trust client metadata: re-derive title/author/pages/category and verify
    //    every submitted upstream ID against Turath/Shamela before publishing anything.
    const turathMetaCache = new Map<number, Promise<TurathBookMetadata | null>>();
    const loadTurathMeta = (turathBookId: number): Promise<TurathBookMetadata | null> => {
      const cached = turathMetaCache.get(turathBookId);
      if (cached) return cached;
      const pending = fetchTurathBookMetadata(turathBookId);
      turathMetaCache.set(turathBookId, pending);
      return pending;
    };

    const verified = await verifyImportAgainstUpstream(parsed.data, {
      discoverTurath: (q) => discoverTurathBooks(q, 24),
      searchShamela: (q) => searchShamelaBooks(q),
      getTurathTitle: async (turathBookId) => (await loadTurathMeta(turathBookId))?.name ?? null,
    });

    if (!verified) {
      return NextResponse.json(
        { error: 'Kitab tidak dapat diverifikasi pada sumber Turath/Shamela.' },
        { status: 422 },
      );
    }

    // 3. Fetch full Turath metadata & Fihris/TOC BEFORE inserting so totalPages/edition are accurate!
    const turathMeta = verified.turathBookId ? await loadTurathMeta(verified.turathBookId) : null;

    const effectiveCatId = turathMeta?.catId ?? verified.shamelaCategoryId ?? 39;
    const catSeed =
      MAKTABAH_CATEGORIES.find((c) => c.shamelaCategoryId === effectiveCatId) ??
      MAKTABAH_CATEGORIES.find((c) => c.shamelaCategoryId === 39) ??
      MAKTABAH_CATEGORIES[0];

    if (!catSeed) {
      return NextResponse.json({ error: 'Kategori default tidak ditemukan.' }, { status: 500 });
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

    const id = `book-${randomUUID()}`;
    const extRef = verified.shamelaBookId
      ? `s-${verified.shamelaBookId}`
      : `t-${verified.turathBookId}`;
    const slug = `kitab-${extRef}`;

    const totalPages = Math.max(
      verified.totalPages ?? 1,
      turathMeta?.maxHeadingPage ?? 1,
    );

    const shortEdition = extractShortEdition(turathMeta?.info);

    await db.insert(maktabahBooks).values({
      id,
      slug,
      shamelaBookId: verified.shamelaBookId,
      turathBookId: verified.turathBookId,
      turathAuthorId: turathMeta?.authorId ?? null,
      categoryId: catSeed.id,
      titleAr: verified.titleAr,
      titleLatin: verified.titleAr,
      arabicNormalized: normalizeArabicSearch(verified.titleAr),
      authorNameAr: verified.authorNameAr,
      authorNameLatin: verified.authorNameAr,
      editionInfo: shortEdition,
      bookInfoAr: turathMeta?.info ?? null,
      totalPages,
      totalVolumes: turathMeta?.totalVolumes ?? 1,
      syncStatus: 'partial',
      isPublished: true,
    });

    if (turathMeta && turathMeta.headings.length > 0) {
      const hierarchical = assignTocParents(
        turathMeta.headings.slice(0, 600).map((h) => ({
          id: `toc-${randomUUID()}`,
          titleAr: h.title,
          level: h.level,
          pageNumber: h.page,
          volumeNumber: 1,
        })),
      );
      await db
        .insert(maktabahToc)
        .values(
          hierarchical.map((h, idx) => ({
            id: h.id,
            bookId: id,
            parentId: h.parentId,
            level: h.level,
            titleAr: h.titleAr,
            pageNumber: h.pageNumber,
            volumeNumber: h.volumeNumber,
            sortOrder: idx + 1,
          })),
        )
        .onConflictDoNothing();
    }

    return NextResponse.json({ bookId: id, slug, reused: false, totalPages }, { status: 201 });
  } catch (err: unknown) {
    // Log internally; never leak driver/SQL error text to anonymous callers.
    console.error('[maktabah/import] failed', err);
    return NextResponse.json(
      { error: 'Gagal mendaftarkan kitab. Silakan coba beberapa saat lagi.' },
      { status: 503 },
    );
  }
}
