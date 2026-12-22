import { NextResponse } from 'next/server';
import { desc, ilike, or } from 'drizzle-orm';
import { containsPattern } from '@/lib/sql-like';
import { db } from '@/db';
import { maktabahBooks, ulama } from '@/db/schema';
import { requireAdminContext } from '@/lib/dal/rbac';
import { authErrorResponse } from '@/lib/security/route-auth';

export const runtime = 'nodejs';

export interface EmbedEntitySearchResult {
  entityType: 'kitab' | 'ulama';
  slug: string;
  title: string;
  subtitle: string;
  meta: string;
  href: string;
}

export async function GET(request: Request): Promise<NextResponse> {
  try {
    await requireAdminContext();
  } catch (err: unknown) {
    const denied = authErrorResponse(err);
    if (denied) return denied;
    throw err;
  }

  const { searchParams } = new URL(request.url);
  const type = searchParams.get('type') === 'ulama' ? 'ulama' : 'kitab';
  const q = (searchParams.get('q') ?? '').trim();
  const pattern = containsPattern(q);

  try {
    if (type === 'kitab') {
      const rows = await db
        .select({
          slug: maktabahBooks.slug,
          titleAr: maktabahBooks.titleAr,
          titleLatin: maktabahBooks.titleLatin,
          authorNameAr: maktabahBooks.authorNameAr,
          totalPages: maktabahBooks.totalPages,
        })
        .from(maktabahBooks)
        .where(
          q
            ? or(
                ilike(maktabahBooks.titleAr, pattern),
                ilike(maktabahBooks.titleLatin, pattern),
                ilike(maktabahBooks.authorNameAr, pattern),
              )
            : undefined,
        )
        .orderBy(desc(maktabahBooks.isCuratedLocal), desc(maktabahBooks.updatedAt))
        .limit(12);

      const items: EmbedEntitySearchResult[] = rows.map((r) => ({
        entityType: 'kitab',
        slug: r.slug,
        title: r.titleAr || r.titleLatin,
        subtitle: r.authorNameAr,
        meta: `${r.totalPages} halaman · Maktabah Kitab`,
        href: `/kitab/${r.slug}`,
      }));

      return NextResponse.json({ ok: true, items });
    }

    const rows = await db
      .select({
        slug: ulama.slug,
        fullName: ulama.fullName,
        arabicName: ulama.arabicName,
        pesantrenName: ulama.pesantrenName,
        primaryFields: ulama.primaryFields,
        birthYear: ulama.birthYear,
        deathYear: ulama.deathYear,
      })
      .from(ulama)
      .where(
        q
          ? or(
              ilike(ulama.fullName, pattern),
              ilike(ulama.arabicName, pattern),
              ilike(ulama.pesantrenName, pattern),
            )
          : undefined,
      )
      .orderBy(desc(ulama.updatedAt))
      .limit(12);

    const items: EmbedEntitySearchResult[] = rows.map((r) => {
      const fieldsLabel = Array.isArray(r.primaryFields) ? r.primaryFields.slice(0, 2).join(', ') : '';
      return {
        entityType: 'ulama',
        slug: r.slug,
        title: r.fullName,
        subtitle: r.arabicName || r.pesantrenName || fieldsLabel,
        meta: [
          fieldsLabel || r.pesantrenName,
          r.birthYear || r.deathYear ? `${r.birthYear ?? '?'}–${r.deathYear ?? '?'}` : null,
        ]
          .filter(Boolean)
          .join(' · '),
        href: `/ulama/${r.slug}`,
      };
    });

    return NextResponse.json({ ok: true, items });
  } catch {
    return NextResponse.json({ ok: true, items: [] });
  }
}
