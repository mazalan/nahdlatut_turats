import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { eq, or } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { maktabahBooks, maktabahCategories, maktabahToc } from '@/db/schema';
import { normalizeArabicSearch } from '@/lib/arabic';
import { MAKTABAH_CATEGORIES } from '@/lib/maktabah/categories';
import { fetchTurathBookMetadata } from '@/lib/maktabah/mcp-client';

const importBookSchema = z.object({
  titleAr: z.string().trim().min(2).max(220),
  authorNameAr: z.string().trim().min(2).max(180),
  shamelaBookId: z.number().int().positive().nullable().optional(),
  turathBookId: z.number().int().positive().nullable().optional(),
  shamelaCategoryId: z.number().int().min(1).max(40).nullable().optional(),
  totalPages: z.number().int().min(1).max(50_000).optional(),
});

interface RawIndexEntry {
  title?: string;
  page?: number;
  page_id?: number;
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body: unknown = await request.json();
    const parsed = importBookSchema.safeParse(body);
    if (!parsed.success || (!parsed.data.shamelaBookId && !parsed.data.turathBookId)) {
      return NextResponse.json(
        { error: 'Data kitab tidak valid atau ID sumber tidak tersedia.' },
        { status: 400 },
      );
    }

    // 1. Check if book already registered locally (avoid duplicates).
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

    // 2. Ensure target category exists in local DB.
    const catSeed =
      MAKTABAH_CATEGORIES.find((c) => c.shamelaCategoryId === parsed.data.shamelaCategoryId) ??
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

    // 3. Register book locally with deterministic slug.
    const id = `book-${randomUUID()}`;
    const extRef = parsed.data.shamelaBookId
      ? `s-${parsed.data.shamelaBookId}`
      : `t-${parsed.data.turathBookId}`;
    const slug = `kitab-${extRef}`;

    await db.insert(maktabahBooks).values({
      id,
      slug,
      shamelaBookId: parsed.data.shamelaBookId ?? null,
      turathBookId: parsed.data.turathBookId ?? null,
      categoryId: catSeed.id,
      titleAr: parsed.data.titleAr,
      titleLatin: parsed.data.titleAr,
      arabicNormalized: normalizeArabicSearch(parsed.data.titleAr),
      authorNameAr: parsed.data.authorNameAr,
      authorNameLatin: parsed.data.authorNameAr,
      totalPages: parsed.data.totalPages ?? 1,
      totalVolumes: 1,
      syncStatus: 'partial',
      isPublished: true,
    });

    // 4. Best-effort: fetch full Fihris/TOC from Turath.io when turathBookId is present.
    if (parsed.data.turathBookId) {
      const meta = await fetchTurathBookMetadata(parsed.data.turathBookId);
      const rawIndexes = meta?.indexes as { headings?: RawIndexEntry[] } | RawIndexEntry[] | undefined;
      const headings = Array.isArray(rawIndexes)
        ? rawIndexes
        : Array.isArray(rawIndexes?.headings)
          ? rawIndexes.headings
          : [];

      const tocRows = headings
        .filter((h) => typeof h.title === 'string' && h.title.trim().length > 0)
        .slice(0, 400)
        .map((h, idx) => ({
          id: `toc-${randomUUID()}`,
          bookId: id,
          parentId: null,
          titleAr: (h.title ?? '').trim(),
          pageNumber: Math.max(1, Number(h.page ?? h.page_id ?? 1) || 1),
          volumeNumber: 1,
          sortOrder: idx + 1,
        }));

      if (tocRows.length > 0) {
        await db.insert(maktabahToc).values(tocRows).onConflictDoNothing();
      }
    }

    return NextResponse.json({ bookId: id, slug, reused: false }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Gagal mendaftarkan kitab. Pastikan PostgreSQL lokal aktif & sudah dimigrasi.',
      },
      { status: 503 },
    );
  }
}
