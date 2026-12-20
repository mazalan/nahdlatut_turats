import { NextResponse } from 'next/server';
import { z } from 'zod';
import { MAKTABAH_CATEGORIES } from '@/lib/maktabah/categories';
import { deduplicateDiscoveredBooks } from '@/lib/maktabah/discovery';
import { discoverTurathBooks, searchShamelaBooks } from '@/lib/maktabah/mcp-client';
import { getMaktabahCatalog } from '@/lib/maktabah/reader-service';

const discoverQuerySchema = z.object({
  q: z.string().trim().min(2).max(160),
  categoryId: z.coerce.number().int().min(1).max(40).optional(),
});

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const parsed = discoverQuerySchema.safeParse({
    q: searchParams.get('q') ?? '',
    categoryId: searchParams.get('categoryId') ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Masukkan minimal 2 karakter kata kunci pencarian.' },
      { status: 400 },
    );
  }

  const catByShamelaId = new Map(MAKTABAH_CATEGORIES.map((c) => [c.shamelaCategoryId, c]));
  const localCatalog = await getMaktabahCatalog();

  const lowerQ = parsed.data.q.toLowerCase();
  const localMatches = localCatalog.books.filter(
    (b) =>
      b.titleLatin.toLowerCase().includes(lowerQ) ||
      b.authorNameLatin.toLowerCase().includes(lowerQ) ||
      b.titleAr.includes(parsed.data.q) ||
      b.authorNameAr.includes(parsed.data.q),
  );

  // Federated upstream lookup (runs in parallel with 10s timeout inside mcp-client)
  const [turathHits, shamelaHits] = await Promise.all([
    discoverTurathBooks(parsed.data.q, 24),
    searchShamelaBooks(parsed.data.q, parsed.data.categoryId ? [parsed.data.categoryId] : []),
  ]);

  const unified = deduplicateDiscoveredBooks(
    localMatches.map((b) => ({
      slug: b.slug,
      shamelaBookId: b.shamelaBookId,
      turathBookId: null,
      titleAr: b.titleAr,
      titleLatin: b.titleLatin,
      authorNameAr: b.authorNameAr,
      authorNameLatin: b.authorNameLatin,
      categoryNameId: b.categoryNameId,
      coverTheme: b.coverTheme,
      totalPages: b.totalPages,
    })),
    [...turathHits, ...shamelaHits],
    (shamelaCatId) => {
      const cat = shamelaCatId ? catByShamelaId.get(shamelaCatId) : undefined;
      return {
        nameId: cat?.nameId ?? 'Khazanah Umum',
        coverTheme: cat?.coverTheme ?? 'emerald',
      };
    },
  );

  return NextResponse.json(
    {
      query: parsed.data.q,
      localCount: localMatches.length,
      archiveCount: unified.filter((i) => i.source === 'archive').length,
      items: unified,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=900',
      },
    },
  );
}
