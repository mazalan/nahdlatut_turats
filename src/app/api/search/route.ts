import { NextRequest, NextResponse } from 'next/server';
import { and, desc, eq, ilike, or } from 'drizzle-orm';
import { db } from '@/db';
import { maktabahBooks, manuscripts, posts, ulama } from '@/db/schema';
import { normalizeArabicSearch } from '@/lib/arabic';
import { enforceRateLimit } from '@/lib/security/request-limit';
import { containsPattern } from '@/lib/sql-like';

export interface PublicSearchResult {
  id: string;
  type: 'kitab' | 'artikel' | 'ulama' | 'manuskrip';
  title: string;
  subtitle: string;
  href: string;
  isArabic?: boolean;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const limited = await enforceRateLimit(request, 'publicSearch');
  if (limited) return limited;

  const raw = request.nextUrl.searchParams.get('q') ?? '';
  const q = raw.trim().slice(0, 100);

  if (q.length < 2) {
    return NextResponse.json({ results: [] as PublicSearchResult[] });
  }

  const pattern = containsPattern(q);
  const arNorm = normalizeArabicSearch(q);
  const arPattern = arNorm.length > 0 ? containsPattern(arNorm) : pattern;

  try {
    const [bookRows, postRows, ulamaRows, msRows] = await Promise.all([
      db
        .select({
          id: maktabahBooks.id,
          slug: maktabahBooks.slug,
          titleAr: maktabahBooks.titleAr,
          titleLatin: maktabahBooks.titleLatin,
          authorNameAr: maktabahBooks.authorNameAr,
          authorNameLatin: maktabahBooks.authorNameLatin,
        })
        .from(maktabahBooks)
        .where(
          and(
            eq(maktabahBooks.isPublished, true),
            or(
              ilike(maktabahBooks.titleLatin, pattern),
              ilike(maktabahBooks.titleAr, pattern),
              ilike(maktabahBooks.arabicNormalized, arPattern),
              ilike(maktabahBooks.authorNameLatin, pattern),
              ilike(maktabahBooks.authorNameAr, pattern),
            ),
          ),
        )
        .limit(8),

      db
        .select({
          id: posts.id,
          slug: posts.slug,
          title: posts.title,
          excerpt: posts.excerpt,
        })
        .from(posts)
        .where(
          and(
            eq(posts.status, 'published'),
            or(ilike(posts.title, pattern), ilike(posts.excerpt, pattern)),
          ),
        )
        .orderBy(desc(posts.publishedAt))
        .limit(5),

      db
        .select({
          id: ulama.id,
          slug: ulama.slug,
          fullName: ulama.fullName,
          arabicName: ulama.arabicName,
          pesantrenName: ulama.pesantrenName,
        })
        .from(ulama)
        .where(
          or(
            ilike(ulama.fullName, pattern),
            ilike(ulama.arabicName, pattern),
            ilike(ulama.pesantrenName, pattern),
          ),
        )
        .limit(5),

      db
        .select({
          id: manuscripts.id,
          slug: manuscripts.slug,
          inventoryCode: manuscripts.inventoryCode,
          title: manuscripts.title,
          collectionOwner: manuscripts.collectionOwner,
        })
        .from(manuscripts)
        .where(
          or(
            ilike(manuscripts.title, pattern),
            ilike(manuscripts.inventoryCode, pattern),
            ilike(manuscripts.collectionOwner, pattern),
          ),
        )
        .limit(4),
    ]);

    const results: PublicSearchResult[] = [
      ...bookRows.map((b) => ({
        id: `kitab-${b.id}`,
        type: 'kitab' as const,
        title: b.titleAr,
        subtitle: b.authorNameAr || b.authorNameLatin || b.titleLatin,
        href: `/kitab/${b.slug}`,
        isArabic: true,
      })),
      ...postRows.map((p) => ({
        id: `post-${p.id}`,
        type: 'artikel' as const,
        title: p.title,
        subtitle: p.excerpt.slice(0, 72),
        href: `/wacana/${p.slug}`,
      })),
      ...ulamaRows.map((u) => ({
        id: `ulama-${u.id}`,
        type: 'ulama' as const,
        title: u.fullName,
        subtitle: u.pesantrenName ?? u.arabicName ?? 'Ulama Nusantara',
        href: `/ulama/${u.slug}`,
      })),
      ...msRows.map((m) => ({
        id: `ms-${m.id}`,
        type: 'manuskrip' as const,
        title: `${m.inventoryCode} — ${m.title}`,
        subtitle: m.collectionOwner,
        href: `/inventaris`,
      })),
    ];

    return NextResponse.json(
      { results },
      { headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60' } },
    );
  } catch {
    return NextResponse.json({ results: [] as PublicSearchResult[] });
  }
}
