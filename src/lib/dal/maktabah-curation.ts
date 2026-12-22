import 'server-only';
import { asc, count, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { maktabahBooks, maktabahCategories, maktabahCurationSettings } from '@/db/schema';
import { normalizeArabicSearch } from '@/lib/arabic';
import { escapeLikePattern } from '@/lib/sql-like';

export type CurationTag =
  | 'unreviewed'
  | 'ahlussunnah'
  | 'perlu_tinjauan'
  | 'disembunyikan'
  | 'netral_ilmu';

export type CurationVisibilityMode = 'show_all' | 'hide_flagged' | 'label_flagged';

export interface CurationCategoryItem {
  id: string;
  nameAr: string;
  nameId: string;
  slug: string;
  coverTheme: string;
  sortOrder: number;
  isVisible: boolean;
  bookCount: number;
}

export interface CurationBookRow {
  id: string;
  slug: string;
  titleAr: string;
  authorNameAr: string;
  categoryNameId: string;
  curationTag: string;
  curationNote: string;
  isPublished: boolean;
}

export interface CurationWorkspacePayload {
  settings: {
    visibilityMode: CurationVisibilityMode;
    watchlistKeywords: string[];
  };
  stats: {
    total: number;
    unreviewed: number;
    ahlussunnah: number;
    perluTinjauan: number;
    disembunyikan: number;
    netralIlmu: number;
  };
  categories: CurationCategoryItem[];
  flaggedBooks: CurationBookRow[];
}

export async function getCurationSettings(): Promise<{
  visibilityMode: CurationVisibilityMode;
  watchlistKeywords: string[];
}> {
  try {
    const [row] = await db
      .select()
      .from(maktabahCurationSettings)
      .where(eq(maktabahCurationSettings.id, 'default'))
      .limit(1);

    const mode: CurationVisibilityMode =
      row?.visibilityMode === 'hide_flagged' || row?.visibilityMode === 'label_flagged'
        ? row.visibilityMode
        : 'show_all';

    return {
      visibilityMode: mode,
      watchlistKeywords: Array.isArray(row?.watchlistKeywords) ? row.watchlistKeywords : [],
    };
  } catch {
    return { visibilityMode: 'show_all', watchlistKeywords: [] };
  }
}

export async function getCurationWorkspaceData(): Promise<CurationWorkspacePayload> {
  const [settings, catRows, countRows, tagCounts, flagged] = await Promise.all([
    getCurationSettings(),
    db.select().from(maktabahCategories).orderBy(asc(maktabahCategories.sortOrder)),
    db
      .select({ categoryId: maktabahBooks.categoryId, cnt: sql<number>`count(*)::int` })
      .from(maktabahBooks)
      .groupBy(maktabahBooks.categoryId),
    db
      .select({ tag: maktabahBooks.curationTag, cnt: count() })
      .from(maktabahBooks)
      .groupBy(maktabahBooks.curationTag),
    db
      .select({
        id: maktabahBooks.id,
        slug: maktabahBooks.slug,
        titleAr: maktabahBooks.titleAr,
        authorNameAr: maktabahBooks.authorNameAr,
        categoryNameId: maktabahCategories.nameId,
        curationTag: maktabahBooks.curationTag,
        curationNote: maktabahBooks.curationNote,
        isPublished: maktabahBooks.isPublished,
      })
      .from(maktabahBooks)
      .innerJoin(maktabahCategories, eq(maktabahBooks.categoryId, maktabahCategories.id))
      .where(
        or(
          eq(maktabahBooks.curationTag, 'perlu_tinjauan'),
          eq(maktabahBooks.curationTag, 'disembunyikan'),
        ),
      )
      .orderBy(asc(maktabahBooks.titleAr))
      .limit(120),
  ]);

  const catCountMap = new Map(countRows.map((c) => [c.categoryId, c.cnt]));
  const tagMap = new Map(tagCounts.map((t) => [t.tag, Number(t.cnt)]));

  const total = Array.from(tagMap.values()).reduce((sum, v) => sum + v, 0);

  return {
    settings,
    stats: {
      total,
      unreviewed: tagMap.get('unreviewed') ?? 0,
      ahlussunnah: tagMap.get('ahlussunnah') ?? 0,
      perluTinjauan: tagMap.get('perlu_tinjauan') ?? 0,
      disembunyikan: tagMap.get('disembunyikan') ?? 0,
      netralIlmu: tagMap.get('netral_ilmu') ?? 0,
    },
    categories: catRows.map((c) => ({
      id: c.id,
      nameAr: c.nameAr,
      nameId: c.nameId,
      slug: c.slug,
      coverTheme: c.coverTheme,
      sortOrder: c.sortOrder,
      isVisible: c.isVisible,
      bookCount: catCountMap.get(c.id) ?? 0,
    })),
    flaggedBooks: flagged,
  };
}

/**
 * Flags unreviewed books matching admin-editable watchlist keywords as `perlu_tinjauan`
 * (NEVER blindly deletes or overwrites curator-verified books).
 */
export async function scanWatchlistAgainstBooks(): Promise<{ flaggedCount: number }> {
  const settings = await getCurationSettings();
  const keywords = settings.watchlistKeywords.map((k) => k.trim()).filter((k) => k.length >= 2);
  if (keywords.length === 0) return { flaggedCount: 0 };

  let flaggedCount = 0;
  for (const kw of keywords) {
    const rawPattern = `%${escapeLikePattern(kw)}%`;
    const normKw = normalizeArabicSearch(kw);
    const normPattern = normKw.length >= 2 ? `%${escapeLikePattern(normKw)}%` : rawPattern;

    const updated = await db
      .update(maktabahBooks)
      .set({
        curationTag: 'perlu_tinjauan',
        curationNote: `Terdeteksi kata kunci watchlist: "${kw}"`,
        updatedAt: new Date(),
      })
      .where(
        sql`${maktabahBooks.curationTag} = 'unreviewed' AND (${ilike(maktabahBooks.authorNameAr, rawPattern)} OR ${ilike(maktabahBooks.titleAr, rawPattern)} OR ${ilike(maktabahBooks.arabicNormalized, normPattern)} OR ${ilike(sql`COALESCE(${maktabahBooks.bookInfoAr}, '')`, rawPattern)})`,
      )
      .returning({ id: maktabahBooks.id });

    flaggedCount += updated.length;
  }

  return { flaggedCount };
}
