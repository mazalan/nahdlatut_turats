import type { MetadataRoute } from 'next';
import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import { maktabahBooks, maktabahCategories } from '@/db/schema';
import { getCurationSettings } from '@/lib/dal/maktabah-curation';
import { buildCanonicalUrl } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const routes = [
    '/',
    '/kitab',
    '/kitab-nusantara',
    '/wacana',
    '/ulama',
    '/ulama/indeks',
    '/peta-ulama',
    '/peta-sanad',
    '/pustaka',
    '/inventaris',
    '/turats-center',
    '/agenda',
    '/store',
    '/tim',
    '/kontributor/daftar',
  ];

  const now = new Date();
  const baseEntries: MetadataRoute.Sitemap = routes.map((route) => ({
    url: buildCanonicalUrl(route),
    lastModified: now,
    changeFrequency: route === '/' || route === '/kitab' ? 'daily' : 'weekly',
    priority: route === '/' ? 1 : route === '/kitab' ? 0.95 : 0.8,
  }));

  try {
    const curation = await getCurationSettings();
    const bookRows = await db
      .select({ slug: maktabahBooks.slug, updatedAt: maktabahBooks.updatedAt })
      .from(maktabahBooks)
      .innerJoin(maktabahCategories, eq(maktabahBooks.categoryId, maktabahCategories.id))
      .where(
        and(
          eq(maktabahBooks.isPublished, true),
          eq(maktabahCategories.isVisible, true),
          curation.visibilityMode === 'hide_flagged'
            ? sql`${maktabahBooks.curationTag} NOT IN ('perlu_tinjauan', 'disembunyikan')`
            : sql`${maktabahBooks.curationTag} <> 'disembunyikan'`,
        ),
      )
      .orderBy(desc(maktabahBooks.isCuratedLocal), desc(maktabahBooks.updatedAt))
      .limit(2000);

    const bookEntries: MetadataRoute.Sitemap = bookRows.map((b) => ({
      url: buildCanonicalUrl(`/kitab/${b.slug}`),
      lastModified: b.updatedAt ?? now,
      changeFrequency: 'monthly',
      priority: 0.7,
    }));

    return [...baseEntries, ...bookEntries];
  } catch {
    return baseEntries;
  }
}
