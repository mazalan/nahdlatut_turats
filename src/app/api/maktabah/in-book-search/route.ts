import { NextResponse } from 'next/server';
import { and, asc, eq, ilike } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { maktabahBooks, maktabahPages } from '@/db/schema';
import { normalizeArabicSearch } from '@/lib/arabic';
import { EDITION_CODES } from '@/lib/maktabah/editions';
import { enforceRateLimit } from '@/lib/security/request-limit';
import { escapeLikePattern } from '@/lib/sql-like';

const querySchema = z.object({
  slug: z.string().trim().min(1).max(160),
  q: z.string().trim().min(2).max(120),
  v: z.coerce.number().int().min(1).max(200).optional(),
  ed: z.enum(EDITION_CODES).optional(),
});

export interface InBookSearchHit {
  pageNumber: number;
  volumeNumber: number;
  snippetAr: string;
}

export async function GET(request: Request): Promise<NextResponse> {
  const limited = await enforceRateLimit(request, 'maktabahPage');
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({
    slug: searchParams.get('slug') ?? '',
    q: searchParams.get('q') ?? '',
    v: searchParams.get('v') ?? undefined,
    ed: searchParams.get('ed') ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json({ hits: [] }, { status: 400 });
  }

  const norm = normalizeArabicSearch(parsed.data.q);
  if (norm.length < 2) {
    return NextResponse.json({ hits: [] }, { status: 200 });
  }

  const [book] = await db
    .select({ id: maktabahBooks.id })
    .from(maktabahBooks)
    .where(eq(maktabahBooks.slug, parsed.data.slug))
    .limit(1);

  if (!book) {
    return NextResponse.json({ hits: [] }, { status: 200 });
  }

  const pattern = `%${escapeLikePattern(norm)}%`;
  const conditions = [
    eq(maktabahPages.bookId, book.id),
    ilike(maktabahPages.bodyNormalizedAr, pattern),
  ];
  if (parsed.data.ed) conditions.push(eq(maktabahPages.editionCode, parsed.data.ed));
  if (parsed.data.v) conditions.push(eq(maktabahPages.volumeNumber, parsed.data.v));

  const rows = await db
    .select({
      pageNumber: maktabahPages.pageNumber,
      volumeNumber: maktabahPages.volumeNumber,
      bodyRawAr: maktabahPages.bodyRawAr,
      bodyNormalizedAr: maktabahPages.bodyNormalizedAr,
    })
    .from(maktabahPages)
    .where(and(...conditions))
    .orderBy(asc(maktabahPages.volumeNumber), asc(maktabahPages.pageNumber))
    .limit(40);

  const hits: InBookSearchHit[] = rows.map((r) => {
    const rawClean = r.bodyRawAr.replace(/\s+/g, ' ').trim();
    const pos = Math.max(0, r.bodyNormalizedAr.indexOf(norm));
    const start = Math.max(0, pos - 60);
    const snippetAr = `${start > 0 ? '…' : ''}${rawClean.slice(start, start + 210)}${rawClean.length > start + 210 ? '…' : ''}`;
    return {
      pageNumber: r.pageNumber,
      volumeNumber: r.volumeNumber,
      snippetAr,
    };
  });

  return NextResponse.json(
    { hits },
    {
      status: 200,
      headers: { 'Cache-Control': 'private, max-age=120' },
    },
  );
}
