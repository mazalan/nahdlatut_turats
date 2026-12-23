import 'server-only';
import { randomUUID } from 'node:crypto';
import { and, asc, count, desc, eq, gte, ilike, inArray, lte, or, sql } from 'drizzle-orm';
import { escapeLikePattern } from '@/lib/sql-like';
import { db } from '@/db';
import {
  maktabahBooks,
  maktabahCategories,
  maktabahPages,
  maktabahToc,
  maktabahTranslations,
} from '@/db/schema';
import { normalizeArabicSearch } from '@/lib/arabic';
import {
  MAKTABAH_CATEGORIES,
  MAKTABAH_RUMPUN,
  SAMPLE_MAKTABAH_BOOKS,
  type CoverTheme,
} from '@/lib/maktabah/categories';
import { getCurationSettings } from '@/lib/dal/maktabah-curation';
import {
  getAvailableEditions,
  resolveEditionForBook,
  type EditionCode,
  type EditionOption,
} from '@/lib/maktabah/editions';
import { extractShortEdition } from '@/lib/maktabah/info-parser';
import { fetchKetabOnlineMetadata, fetchKetabOnlinePage } from '@/lib/maktabah/ketab-online-client';
import {
  fetchShamelaPageWithFootnotes,
  fetchTurathBookMetadata,
  fetchTurathPage,
} from '@/lib/maktabah/mcp-client';
import {
  buildAcademicCitation,
  cleanUpstreamKitabText,
  parseMatanAndSyarah,
} from '@/lib/maktabah/parser';
import { assignTocParents } from '@/lib/maktabah/toc-tree';

export interface CatalogBookCard {
  id: string;
  slug: string;
  shamelaBookId: number | null;
  turathBookId: number | null;
  ketabOnlineBookId?: number | null;
  defaultEdition?: string | null;
  turathAuthorId: number | null;
  categoryId: string;
  categorySlug: string;
  categoryNameId: string;
  coverTheme: CoverTheme;
  titleAr: string;
  titleLatin: string;
  authorNameAr: string;
  authorNameLatin: string;
  editionInfo: string | null;
  bookInfoAr: string | null;
  totalPages: number;
  totalVolumes: number;
  syncStatus: 'partial' | 'syncing' | 'complete';
}

export interface MaktabahCategorySummary {
  id: string;
  slug: string;
  nameAr: string;
  nameId: string;
  coverTheme: CoverTheme;
}

export interface QueryMaktabahBooksInput {
  page?: number;
  limit?: number;
  rumpunId?: string;
  categoryId?: string;
  q?: string;
}

export interface PaginatedMaktabahBooksResult {
  source: 'database' | 'fallback';
  categories: MaktabahCategorySummary[];
  items: CatalogBookCard[];
  total: number;
  totalAll: number;
  page: number;
  limit: number;
  totalPages: number;
  categoryCounts: Record<string, number>;
}

export interface ReaderPageData {
  id: string;
  bookId: string;
  editionCode?: EditionCode;
  volumeNumber: number;
  pageNumber: number;
  bodyRawAr: string;
  matanAr: string | null;
  syarahAr: string;
  footnotesAr: string | null;
  bodyDiacritizedAr: string | null;
  citationText: string;
  isCuratedLocal: boolean;
  cachedTranslationModern: string | null;
  cachedTranslationPesantren: string | null;
}

export interface ReaderTocItem {
  id: string;
  parentId: string | null;
  level: number;
  titleAr: string;
  volumeNumber: number;
  pageNumber: number;
}

export interface BookReaderPayload {
  source: 'database' | 'fallback';
  book: CatalogBookCard;
  editionCode?: EditionCode;
  availableEditions?: EditionOption[];
  toc: ReaderTocItem[];
  page: ReaderPageData | null;
  allPages: ReaderPageData[];
  availablePageNumbers: number[];
}

function mapSampleBooks(): CatalogBookCard[] {
  const catMap = new Map(MAKTABAH_CATEGORIES.map((c) => [c.id, c]));
  return SAMPLE_MAKTABAH_BOOKS.map((b) => {
    const cat = catMap.get(b.categoryId);
    return {
      id: b.id,
      slug: b.slug,
      shamelaBookId: b.shamelaBookId,
      turathBookId: null,
      turathAuthorId: null,
      categoryId: b.categoryId,
      categorySlug: cat?.slug ?? 'umum',
      categoryNameId: b.categoryNameId,
      coverTheme: b.coverTheme,
      titleAr: b.titleAr,
      titleLatin: b.titleLatin,
      authorNameAr: b.authorNameAr,
      authorNameLatin: b.authorNameLatin,
      editionInfo: b.editionInfo,
      bookInfoAr: null,
      totalPages: b.totalPages,
      totalVolumes: b.totalVolumes,
      syncStatus: b.syncStatus,
    };
  });
}

function resolveCategoryIdsForRumpun(rumpunId?: string): string[] | null {
  if (!rumpunId || rumpunId === 'ALL') return null;
  const rumpun = MAKTABAH_RUMPUN.find((r) => r.id === rumpunId);
  if (!rumpun) return null;
  const allowedShamela = new Set<number>(rumpun.categoryIds);
  return MAKTABAH_CATEGORIES.filter((c) => allowedShamela.has(c.shamelaCategoryId)).map(
    (c) => c.id,
  );
}

/**
 * Server-side paginated catalog query with grouped SQL category counts (anti-N+1).
 * Scales cleanly to 8,609+ metadata entries without shipping the full table to browsers.
 */
export async function queryMaktabahBooks(
  params: QueryMaktabahBooksInput = {},
): Promise<PaginatedMaktabahBooksResult> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const limit = Math.min(60, Math.max(1, Math.floor(params.limit ?? 24)));
  const offset = (page - 1) * limit;
  const rawQuery = (params.q ?? '').trim();
  const normalizedQuery = normalizeArabicSearch(rawQuery);
  const categoryId =
    params.categoryId && params.categoryId !== 'ALL' ? params.categoryId : undefined;
  const rumpunCatIds = !categoryId ? resolveCategoryIdsForRumpun(params.rumpunId) : null;

  try {
    const curation = await getCurationSettings();
    const conditions = [
      eq(maktabahBooks.isPublished, true),
      eq(maktabahCategories.isVisible, true),
    ];
    if (curation.visibilityMode === 'hide_flagged') {
      conditions.push(
        sql`${maktabahBooks.curationTag} NOT IN ('perlu_tinjauan', 'disembunyikan')`,
      );
    } else {
      conditions.push(sql`${maktabahBooks.curationTag} <> 'disembunyikan'`);
    }
    if (categoryId) {
      conditions.push(eq(maktabahBooks.categoryId, categoryId));
    } else if (rumpunCatIds && rumpunCatIds.length > 0) {
      conditions.push(inArray(maktabahBooks.categoryId, rumpunCatIds));
    }

    if (rawQuery.length > 0) {
      const likeLatin = `%${escapeLikePattern(rawQuery)}%`;
      const searchParts = [
        ilike(maktabahBooks.titleLatin, likeLatin),
        ilike(maktabahBooks.authorNameLatin, likeLatin),
        ilike(maktabahBooks.authorNameAr, likeLatin),
        ilike(maktabahBooks.titleAr, likeLatin),
      ];
      if (normalizedQuery.length > 0) {
        searchParts.push(
          ilike(maktabahBooks.arabicNormalized, `%${escapeLikePattern(normalizedQuery)}%`),
        );
      }
      const searchCond = or(...searchParts);
      if (searchCond) conditions.push(searchCond);
    }

    const whereClause = and(...conditions);

    const [dbCats, countRows, totalRows, dbBooks] = await Promise.all([
      db
        .select({
          id: maktabahCategories.id,
          slug: maktabahCategories.slug,
          nameAr: maktabahCategories.nameAr,
          nameId: maktabahCategories.nameId,
          coverTheme: maktabahCategories.coverTheme,
        })
        .from(maktabahCategories)
        .where(eq(maktabahCategories.isVisible, true))
        .orderBy(asc(maktabahCategories.sortOrder)),
      db
        .select({
          categoryId: maktabahBooks.categoryId,
          total: sql<number>`count(*)::int`,
        })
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
        .groupBy(maktabahBooks.categoryId),
      db
        .select({ total: count() })
        .from(maktabahBooks)
        .innerJoin(maktabahCategories, eq(maktabahBooks.categoryId, maktabahCategories.id))
        .where(whereClause),
      db
        .select({
          id: maktabahBooks.id,
          slug: maktabahBooks.slug,
          shamelaBookId: maktabahBooks.shamelaBookId,
          turathBookId: maktabahBooks.turathBookId,
          ketabOnlineBookId: maktabahBooks.ketabOnlineBookId,
          defaultEdition: maktabahBooks.defaultEdition,
          turathAuthorId: maktabahBooks.turathAuthorId,
          categoryId: maktabahBooks.categoryId,
          categorySlug: maktabahCategories.slug,
          categoryNameId: maktabahCategories.nameId,
          coverTheme: maktabahCategories.coverTheme,
          titleAr: maktabahBooks.titleAr,
          titleLatin: maktabahBooks.titleLatin,
          authorNameAr: maktabahBooks.authorNameAr,
          authorNameLatin: maktabahBooks.authorNameLatin,
          editionInfo: maktabahBooks.editionInfo,
          bookInfoAr: maktabahBooks.bookInfoAr,
          totalPages: maktabahBooks.totalPages,
          totalVolumes: maktabahBooks.totalVolumes,
          syncStatus: maktabahBooks.syncStatus,
        })
        .from(maktabahBooks)
        .innerJoin(maktabahCategories, eq(maktabahBooks.categoryId, maktabahCategories.id))
        .where(whereClause)
        .orderBy(desc(maktabahBooks.isCuratedLocal), asc(maktabahBooks.titleLatin), asc(maktabahBooks.id))
        .limit(limit)
        .offset(offset),
    ]);

    const categoryCounts: Record<string, number> = {};
    let totalAll = 0;
    for (const row of countRows) {
      const cnt = Number(row.total) || 0;
      categoryCounts[row.categoryId] = cnt;
      totalAll += cnt;
    }

    if (totalAll === 0) {
      throw new Error('Use curated fallback books when DB catalog is empty');
    }

    const total = Number(totalRows[0]?.total ?? 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));

    return {
      source: 'database',
      categories: dbCats.length > 0 ? dbCats : MAKTABAH_CATEGORIES.map((c) => ({ ...c })),
      items: dbBooks,
      total,
      totalAll,
      page: Math.min(page, totalPages),
      limit,
      totalPages,
      categoryCounts,
    };
  } catch {
    const sampleBooks = mapSampleBooks();
    const categoryCounts: Record<string, number> = {};
    for (const b of sampleBooks) {
      categoryCounts[b.categoryId] = (categoryCounts[b.categoryId] ?? 0) + 1;
    }

    const rumpunSet = rumpunCatIds ? new Set(rumpunCatIds) : null;
    const lowerQ = rawQuery.toLowerCase();
    const filtered = sampleBooks.filter((b) => {
      if (categoryId && b.categoryId !== categoryId) return false;
      if (!categoryId && rumpunSet && !rumpunSet.has(b.categoryId)) return false;
      if (!rawQuery) return true;
      return (
        b.titleLatin.toLowerCase().includes(lowerQ) ||
        b.authorNameLatin.toLowerCase().includes(lowerQ) ||
        b.categoryNameId.toLowerCase().includes(lowerQ) ||
        (normalizedQuery.length > 0 &&
          (normalizeArabicSearch(b.titleAr).includes(normalizedQuery) ||
            normalizeArabicSearch(b.authorNameAr).includes(normalizedQuery)))
      );
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);

    return {
      source: 'fallback',
      categories: MAKTABAH_CATEGORIES.map((c) => ({
        id: c.id,
        slug: c.slug,
        nameAr: c.nameAr,
        nameId: c.nameId,
        coverTheme: c.coverTheme,
      })),
      items: filtered.slice((safePage - 1) * limit, safePage * limit),
      total,
      totalAll: sampleBooks.length,
      page: safePage,
      limit,
      totalPages,
      categoryCounts,
    };
  }
}

export async function searchLocalMaktabahBooks(
  rawQuery: string,
  limit = 30,
): Promise<CatalogBookCard[]> {
  const res = await queryMaktabahBooks({ page: 1, limit, q: rawQuery });
  return res.items;
}

export async function getMaktabahCatalog(limit = 200): Promise<{
  source: 'database' | 'fallback';
  categories: MaktabahCategorySummary[];
  books: CatalogBookCard[];
}> {
  const res = await queryMaktabahBooks({ page: 1, limit: Math.min(200, Math.max(1, limit)) });
  return {
    source: res.source,
    categories: res.categories,
    books: res.items,
  };
}

const globalForPageFetch = globalThis as unknown as {
  ntPageInFlight?: Map<string, Promise<ReaderPageData | null>>;
  ntPageNegCache?: Map<string, number>;
};

const pageInFlightMap = (globalForPageFetch.ntPageInFlight ??= new Map());
const pageNegCacheMap = (globalForPageFetch.ntPageNegCache ??= new Map());
const PAGE_NEG_CACHE_TTL_MS = 45_000;

async function readThroughSinglePage(
  book: CatalogBookCard,
  volumeNumber: number,
  pageNumber: number,
  requestedEdition?: EditionCode,
): Promise<ReaderPageData | null> {
  const editionCode = resolveEditionForBook(book, requestedEdition);
  const key = `${book.id}:${editionCode}:v${volumeNumber}:p${pageNumber}`;

  // Negative cache: fail fast for 45s instead of hammering a slow/404 upstream page repeatedly.
  const negExp = pageNegCacheMap.get(key);
  if (negExp && negExp > Date.now()) {
    return null;
  }

  // Coalesce concurrent requests for the exact same page into ONE upstream call.
  const existingTask = pageInFlightMap.get(key);
  if (existingTask) return existingTask;

  const task = runReadThroughSinglePage(book, volumeNumber, pageNumber, editionCode, requestedEdition)
    .then((result) => {
      if (!result) {
        if (pageNegCacheMap.size >= 500) {
          const oldest = pageNegCacheMap.keys().next().value;
          if (typeof oldest === 'string') pageNegCacheMap.delete(oldest);
        }
        pageNegCacheMap.set(key, Date.now() + PAGE_NEG_CACHE_TTL_MS);
      } else {
        pageNegCacheMap.delete(key);
      }
      return result;
    })
    .finally(() => {
      pageInFlightMap.delete(key);
    });

  pageInFlightMap.set(key, task);
  return task;
}

async function runReadThroughSinglePage(
  book: CatalogBookCard,
  volumeNumber: number,
  pageNumber: number,
  editionCode: EditionCode,
  requestedEdition?: EditionCode,
): Promise<ReaderPageData | null> {
  let rawText: string | null = null;
  let footnotes: string | null = null;
  let upstreamPageId = String(pageNumber);
  let citationMarkdown: string | null = null;

  const tryCet1 = async (): Promise<void> => {
    if (!book.shamelaBookId || rawText) return;
    const remote = await fetchShamelaPageWithFootnotes(book.shamelaBookId, pageNumber);
    if (remote?.body) {
      rawText = remote.body;
      footnotes = remote.footnotes ? cleanUpstreamKitabText(remote.footnotes) : null;
      upstreamPageId = String(remote.pageId);
      citationMarkdown = remote.citationMarkdown;
    }
  };

  const tryCet2 = async (): Promise<void> => {
    if (!book.turathBookId || rawText) return;
    const remote = await fetchTurathPage(book.turathBookId, pageNumber);
    if (remote?.text) {
      rawText = remote.text;
      upstreamPageId = String(remote.pageId);
    }
  };

  const tryCet3 = async (): Promise<void> => {
    if (!book.ketabOnlineBookId || rawText) return;
    const remote = await fetchKetabOnlinePage(book.ketabOnlineBookId, pageNumber, volumeNumber);
    if (remote?.body) {
      rawText = remote.body;
      footnotes = remote.footnotes ? cleanUpstreamKitabText(remote.footnotes) : null;
      upstreamPageId = String(remote.pageNumber);
    }
  };

  if (editionCode === 'cet3') {
    await tryCet3();
    if (!rawText && !requestedEdition) {
      await tryCet1();
      await tryCet2();
    }
  } else if (editionCode === 'cet2') {
    await tryCet2();
    if (!rawText && !requestedEdition) {
      await tryCet1();
      await tryCet3();
    }
  } else {
    await tryCet1();
    if (!rawText && !requestedEdition) {
      await tryCet2();
      await tryCet3();
    }
  }

  if (!rawText) return null;

  const cleaned = cleanUpstreamKitabText(rawText);
  const parsed = parseMatanAndSyarah(cleaned);
  const pageId = `mpage-${randomUUID()}`;
  const citationText = buildAcademicCitation({
    authorNameLatin: book.authorNameLatin,
    titleLatin: book.titleLatin,
    volumeNumber,
    pageNumber,
    editionInfo: book.editionInfo,
  });

  await db
    .insert(maktabahPages)
    .values({
      id: pageId,
      bookId: book.id,
      editionCode,
      volumeNumber,
      pageNumber,
      shamelaPageId: upstreamPageId,
      bodyRawAr: cleaned,
      matanAr: parsed.matanAr,
      syarahAr: parsed.syarahAr,
      footnotesAr: footnotes,
      bodyNormalizedAr: normalizeArabicSearch(cleaned),
      citationMarkdown: citationMarkdown ?? citationText,
      isCuratedLocal: false,
    })
    .onConflictDoNothing();

  // Re-read row in case concurrent request inserted it first (keeps canonical DB id).
  const [persisted] = await db
    .select({ id: maktabahPages.id })
    .from(maktabahPages)
    .where(
      and(
        eq(maktabahPages.bookId, book.id),
        eq(maktabahPages.editionCode, editionCode),
        eq(maktabahPages.volumeNumber, volumeNumber),
        eq(maktabahPages.pageNumber, pageNumber),
      ),
    )
    .limit(1);

  return {
    id: persisted?.id ?? pageId,
    bookId: book.id,
    editionCode,
    volumeNumber,
    pageNumber,
    bodyRawAr: cleaned,
    matanAr: parsed.matanAr,
    syarahAr: parsed.syarahAr,
    footnotesAr: footnotes,
    bodyDiacritizedAr: null,
    citationText,
    isCuratedLocal: false,
    cachedTranslationModern: null,
    cachedTranslationPesantren: null,
  };
}

async function ensureBookMetadataBackfilled(
  dbBook: CatalogBookCard,
  existingToc: ReaderTocItem[],
): Promise<{ book: CatalogBookCard; toc: ReaderTocItem[] }> {
  if (!dbBook.turathBookId && !dbBook.ketabOnlineBookId) {
    return { book: dbBook, toc: existingToc };
  }
  const needsHierarchyUpgrade =
    existingToc.length > 0 && existingToc.every((t) => t.parentId === null && t.level === 1);
  const needsInfoBackfill = !dbBook.bookInfoAr || !dbBook.turathAuthorId;
  if (
    existingToc.length > 0 &&
    !needsHierarchyUpgrade &&
    !needsInfoBackfill &&
    dbBook.totalPages > 1
  ) {
    return { book: dbBook, toc: existingToc };
  }

  if (!dbBook.turathBookId && dbBook.ketabOnlineBookId) {
    const cet3Meta = await fetchKetabOnlineMetadata(dbBook.ketabOnlineBookId);
    if (!cet3Meta) return { book: dbBook, toc: existingToc };
    const nextTotalPages = Math.max(dbBook.totalPages, cet3Meta.totalPages);
    const nextTotalVolumes = Math.max(dbBook.totalVolumes, cet3Meta.totalVolumes);
    const nextInfo = dbBook.bookInfoAr ?? cet3Meta.infoAr;
    await db
      .update(maktabahBooks)
      .set({
        totalPages: nextTotalPages,
        totalVolumes: nextTotalVolumes,
        bookInfoAr: nextInfo,
        updatedAt: new Date(),
      })
      .where(eq(maktabahBooks.id, dbBook.id));

    let toc = existingToc;
    if (existingToc.length === 0 && cet3Meta.headings.length > 0) {
      const hierarchical = assignTocParents(
        cet3Meta.headings.map((h) => ({
          id: `toc-${randomUUID()}`,
          titleAr: h.title,
          level: h.level,
          pageNumber: h.page,
          volumeNumber: h.volume,
        })),
      );
      const rowsToInsert = hierarchical.map((h, idx) => ({
        id: h.id,
        bookId: dbBook.id,
        parentId: h.parentId,
        level: h.level,
        titleAr: h.titleAr,
        pageNumber: h.pageNumber,
        volumeNumber: h.volumeNumber,
        sortOrder: idx + 1,
      }));
      await db.insert(maktabahToc).values(rowsToInsert).onConflictDoNothing();
      toc = rowsToInsert.map((r) => ({
        id: r.id,
        parentId: r.parentId,
        level: r.level,
        titleAr: r.titleAr,
        volumeNumber: r.volumeNumber,
        pageNumber: r.pageNumber,
      }));
    }
    return {
      book: {
        ...dbBook,
        totalPages: nextTotalPages,
        totalVolumes: nextTotalVolumes,
        bookInfoAr: nextInfo,
      },
      toc,
    };
  }

  if (!dbBook.turathBookId) return { book: dbBook, toc: existingToc };

  const meta = await fetchTurathBookMetadata(dbBook.turathBookId);
  if (!meta) return { book: dbBook, toc: existingToc };

  const nextTotalPages = Math.max(dbBook.totalPages, meta.maxHeadingPage);
  const nextTotalVolumes = Math.max(dbBook.totalVolumes, meta.totalVolumes);
  const shortEdition = dbBook.editionInfo ?? extractShortEdition(meta.info);
  const nextBookInfoAr = dbBook.bookInfoAr ?? meta.info ?? null;
  const nextTurathAuthorId = dbBook.turathAuthorId ?? meta.authorId ?? null;

  await db
    .update(maktabahBooks)
    .set({
      totalPages: nextTotalPages,
      totalVolumes: nextTotalVolumes,
      editionInfo: shortEdition,
      bookInfoAr: nextBookInfoAr,
      turathAuthorId: nextTurathAuthorId,
      updatedAt: new Date(),
    })
    .where(eq(maktabahBooks.id, dbBook.id));

  let toc = existingToc;
  if ((existingToc.length === 0 || needsHierarchyUpgrade) && meta.headings.length > 0) {
    if (needsHierarchyUpgrade) {
      await db.delete(maktabahToc).where(eq(maktabahToc.bookId, dbBook.id));
    }
    const hierarchical = assignTocParents(
      meta.headings.slice(0, 600).map((h) => ({
        id: `toc-${randomUUID()}`,
        titleAr: h.title,
        level: h.level,
        pageNumber: h.page,
        volumeNumber: 1,
      })),
    );
    const rowsToInsert = hierarchical.map((h, idx) => ({
      id: h.id,
      bookId: dbBook.id,
      parentId: h.parentId,
      level: h.level,
      titleAr: h.titleAr,
      pageNumber: h.pageNumber,
      volumeNumber: h.volumeNumber,
      sortOrder: idx + 1,
    }));
    await db.insert(maktabahToc).values(rowsToInsert).onConflictDoNothing();
    toc = rowsToInsert.map((r) => ({
      id: r.id,
      parentId: r.parentId,
      level: r.level,
      titleAr: r.titleAr,
      volumeNumber: r.volumeNumber,
      pageNumber: r.pageNumber,
    }));
  }

  return {
    book: {
      ...dbBook,
      totalPages: nextTotalPages,
      totalVolumes: nextTotalVolumes,
      editionInfo: shortEdition,
      bookInfoAr: nextBookInfoAr,
      turathAuthorId: nextTurathAuthorId,
    },
    toc,
  };
}

async function loadDbBookBySlug(slug: string): Promise<CatalogBookCard | null> {
  const [dbBook] = await db
    .select({
      id: maktabahBooks.id,
      slug: maktabahBooks.slug,
      shamelaBookId: maktabahBooks.shamelaBookId,
      turathBookId: maktabahBooks.turathBookId,
      ketabOnlineBookId: maktabahBooks.ketabOnlineBookId,
      defaultEdition: maktabahBooks.defaultEdition,
      turathAuthorId: maktabahBooks.turathAuthorId,
      categoryId: maktabahBooks.categoryId,
      categorySlug: maktabahCategories.slug,
      categoryNameId: maktabahCategories.nameId,
      coverTheme: maktabahCategories.coverTheme,
      titleAr: maktabahBooks.titleAr,
      titleLatin: maktabahBooks.titleLatin,
      authorNameAr: maktabahBooks.authorNameAr,
      authorNameLatin: maktabahBooks.authorNameLatin,
      editionInfo: maktabahBooks.editionInfo,
      bookInfoAr: maktabahBooks.bookInfoAr,
      totalPages: maktabahBooks.totalPages,
      totalVolumes: maktabahBooks.totalVolumes,
      syncStatus: maktabahBooks.syncStatus,
    })
    .from(maktabahBooks)
    .innerJoin(maktabahCategories, eq(maktabahBooks.categoryId, maktabahCategories.id))
    .where(eq(maktabahBooks.slug, slug))
    .limit(1);

  return dbBook ?? null;
}

async function loadOrAutoRegisterBookBySlug(slug: string): Promise<CatalogBookCard | null> {
  const existing = await loadDbBookBySlug(slug);
  if (existing) return existing;

  // Seamless opening for live Takhrij search results (Cet. 1 / Cet. 2 / Cet. 3) not yet cached locally.
  const shamelaMatch = /^kitab-s-(\d+)$/.exec(slug);
  const turathMatch = /^kitab-t-(\d+)$/.exec(slug);
  const cet3Match = /^kitab-c3-(\d+)$/.exec(slug);
  if (!shamelaMatch && !turathMatch && !cet3Match) return null;

  const fallbackCat = await db
    .select({ id: maktabahCategories.id })
    .from(maktabahCategories)
    .where(eq(maktabahCategories.id, 'mcat-39'))
    .limit(1);
  const anyCat =
    fallbackCat[0]?.id ??
    (await db.select({ id: maktabahCategories.id }).from(maktabahCategories).limit(1))[0]?.id;
  if (!anyCat) return null;

  if (shamelaMatch) {
    const sId = Number(shamelaMatch[1]);
    await db
      .insert(maktabahBooks)
      .values({
        id: `book-${randomUUID()}`,
        slug,
        shamelaBookId: sId,
        defaultEdition: 'cet1',
        categoryId: anyCat,
        titleAr: `كتاب مرجعي #${sId}`,
        titleLatin: `Kitab Referensi #${sId}`,
        arabicNormalized: `كتاب مرجعي ${sId}`,
        authorNameAr: 'مؤلف كتاب',
        authorNameLatin: 'Pengarang',
        totalPages: 50,
        totalVolumes: 1,
        syncStatus: 'partial',
        isPublished: true,
      })
      .onConflictDoNothing();
    return loadDbBookBySlug(slug);
  }

  if (turathMatch) {
    const tId = Number(turathMatch[1]);
    const meta = await fetchTurathBookMetadata(tId).catch(() => null);
    const titleAr = meta?.name?.trim() || `كتاب تراثي #${tId}`;
    await db
      .insert(maktabahBooks)
      .values({
        id: `book-${randomUUID()}`,
        slug,
        turathBookId: tId,
        turathAuthorId: meta?.authorId ?? null,
        defaultEdition: 'cet2',
        categoryId: anyCat,
        titleAr,
        titleLatin: titleAr,
        arabicNormalized: normalizeArabicSearch(titleAr),
        authorNameAr: 'مؤلف كتاب',
        authorNameLatin: 'Pengarang',
        bookInfoAr: meta?.info ?? null,
        totalPages: Math.max(1, meta?.maxHeadingPage ?? 50),
        totalVolumes: Math.max(1, meta?.totalVolumes ?? 1),
        syncStatus: 'partial',
        isPublished: true,
      })
      .onConflictDoNothing();
    return loadDbBookBySlug(slug);
  }

  if (cet3Match) {
    const cId = Number(cet3Match[1]);
    const meta = await fetchKetabOnlineMetadata(cId).catch(() => null);
    const titleAr = meta?.titleAr?.trim() || `كتاب #${cId}`;
    await db
      .insert(maktabahBooks)
      .values({
        id: `book-${randomUUID()}`,
        slug,
        ketabOnlineBookId: cId,
        defaultEdition: 'cet3',
        categoryId: anyCat,
        titleAr,
        titleLatin: titleAr,
        arabicNormalized: normalizeArabicSearch(titleAr),
        authorNameAr: 'مؤلف كتاب',
        authorNameLatin: 'Pengarang',
        bookInfoAr: meta?.infoAr ?? null,
        totalPages: Math.max(1, meta?.totalPages ?? 50),
        totalVolumes: Math.max(1, meta?.totalVolumes ?? 1),
        syncStatus: 'partial',
        isPublished: true,
      })
      .onConflictDoNothing();
    return loadDbBookBySlug(slug);
  }

  return null;
}

export async function getBookWithReaderPage(
  slug: string,
  pageNumber = 1,
  volumeNumber = 1,
  requestedEdition?: string,
): Promise<BookReaderPayload | null> {
  const safePage = Math.max(1, Math.floor(pageNumber));
  const safeVolume = Math.max(1, Math.floor(volumeNumber));

  try {
    const rawDbBook = await loadOrAutoRegisterBookBySlug(slug);

    if (rawDbBook) {
      const activeEdition = resolveEditionForBook(rawDbBook, requestedEdition);
      const availableEditions = getAvailableEditions(rawDbBook);
      const [initialToc, siblingRows] = await Promise.all([
        db
          .select({
            id: maktabahToc.id,
            parentId: maktabahToc.parentId,
            level: maktabahToc.level,
            titleAr: maktabahToc.titleAr,
            volumeNumber: maktabahToc.volumeNumber,
            pageNumber: maktabahToc.pageNumber,
          })
          .from(maktabahToc)
          .where(eq(maktabahToc.bookId, rawDbBook.id))
          .orderBy(asc(maktabahToc.sortOrder)),
        db
          .select({
            id: maktabahPages.id,
            bookId: maktabahPages.bookId,
            editionCode: maktabahPages.editionCode,
            volumeNumber: maktabahPages.volumeNumber,
            pageNumber: maktabahPages.pageNumber,
            bodyRawAr: maktabahPages.bodyRawAr,
            matanAr: maktabahPages.matanAr,
            syarahAr: maktabahPages.syarahAr,
            footnotesAr: maktabahPages.footnotesAr,
            bodyDiacritizedAr: maktabahPages.bodyDiacritizedAr,
            isCuratedLocal: maktabahPages.isCuratedLocal,
          })
          .from(maktabahPages)
          .where(
            and(
              eq(maktabahPages.bookId, rawDbBook.id),
              eq(maktabahPages.editionCode, activeEdition),
              eq(maktabahPages.volumeNumber, safeVolume),
            ),
          )
          .orderBy(asc(maktabahPages.pageNumber))
          .limit(60),
      ]);

      // Self-heal metadata/TOC/totalPages for books imported before metadata fix (e.g. kitab-t-35120).
      const { book: dbBook, toc: tocRows } = await ensureBookMetadataBackfilled(
        rawDbBook,
        initialToc,
      );

      const mappedPages: ReaderPageData[] = siblingRows.map((sp) => ({
        id: sp.id,
        bookId: sp.bookId,
        editionCode: activeEdition,
        volumeNumber: sp.volumeNumber,
        pageNumber: sp.pageNumber,
        bodyRawAr: sp.bodyRawAr,
        matanAr: sp.matanAr,
        syarahAr: sp.syarahAr ?? sp.bodyRawAr,
        footnotesAr: sp.footnotesAr,
        bodyDiacritizedAr: sp.bodyDiacritizedAr,
        citationText: buildAcademicCitation({
          authorNameLatin: dbBook.authorNameLatin,
          titleLatin: dbBook.titleLatin,
          volumeNumber: sp.volumeNumber,
          pageNumber: sp.pageNumber,
          editionInfo: dbBook.editionInfo,
        }),
        isCuratedLocal: sp.isCuratedLocal,
        cachedTranslationModern: null,
        cachedTranslationPesantren: null,
      }));

      // Ensure BOTH the requested page AND its facing spread page (safePage + 1) exist!
      const targets = [safePage, safePage + 1].filter(
        (p) => !mappedPages.some((mp) => mp.pageNumber === p),
      );
      if (targets.length > 0) {
        const fetchedList = await Promise.all(
          targets.map((p) => readThroughSinglePage(dbBook, safeVolume, p, activeEdition)),
        );
        for (const item of fetchedList) {
          if (item) mappedPages.push(item);
        }
        mappedPages.sort((a, b) => a.pageNumber - b.pageNumber);
      }

      const currentPage = mappedPages.find((p) => p.pageNumber === safePage) ?? mappedPages[0] ?? null;

      if (currentPage) {
        const transRows = await db
          .select({
            style: maktabahTranslations.style,
            translatedText: maktabahTranslations.translatedText,
          })
          .from(maktabahTranslations)
          .where(eq(maktabahTranslations.pageId, currentPage.id));

        currentPage.cachedTranslationModern =
          transRows.find((t) => t.style === 'modern_id')?.translatedText ?? null;
        currentPage.cachedTranslationPesantren =
          transRows.find((t) => t.style === 'tahqiq_pesantren')?.translatedText ?? null;
      }

      return {
        source: 'database',
        book: dbBook,
        editionCode: activeEdition,
        availableEditions,
        toc: tocRows,
        availablePageNumbers: mappedPages.map((p) => p.pageNumber),
        allPages: mappedPages,
        page: currentPage,
      };
    }
  } catch {
    // Fall back to curated sample library when PostgreSQL is offline or unseeded.
  }

  const sample = SAMPLE_MAKTABAH_BOOKS.find((b) => b.slug === slug);
  if (!sample) return null;

  const cat = MAKTABAH_CATEGORIES.find((c) => c.id === sample.categoryId);
  const mappedAllPages: ReaderPageData[] = sample.pages.map((sp) => ({
    id: `${sample.id}-v${sp.volumeNumber}-p${sp.pageNumber}`,
    bookId: sample.id,
    volumeNumber: sp.volumeNumber,
    pageNumber: sp.pageNumber,
    bodyRawAr: sp.syarahAr,
    matanAr: sp.matanAr,
    syarahAr: sp.syarahAr,
    footnotesAr: sp.footnotesAr,
    bodyDiacritizedAr: sp.bodyDiacritizedAr,
    citationText: buildAcademicCitation({
      authorNameLatin: sample.authorNameLatin,
      titleLatin: sample.titleLatin,
      volumeNumber: sp.volumeNumber,
      pageNumber: sp.pageNumber,
      editionInfo: sample.editionInfo,
    }),
    isCuratedLocal: true,
    cachedTranslationModern: sp.cachedTranslationModern,
    cachedTranslationPesantren: sp.cachedTranslationPesantren,
  }));

  const samplePage =
    mappedAllPages.find((p) => p.volumeNumber === safeVolume && p.pageNumber === safePage) ??
    mappedAllPages[0] ??
    null;

  return {
    source: 'fallback',
    book: {
      id: sample.id,
      slug: sample.slug,
      shamelaBookId: sample.shamelaBookId,
      turathBookId: null,
      turathAuthorId: null,
      categoryId: sample.categoryId,
      categorySlug: cat?.slug ?? 'umum',
      categoryNameId: sample.categoryNameId,
      coverTheme: sample.coverTheme,
      titleAr: sample.titleAr,
      titleLatin: sample.titleLatin,
      authorNameAr: sample.authorNameAr,
      authorNameLatin: sample.authorNameLatin,
      editionInfo: sample.editionInfo,
      bookInfoAr: null,
      totalPages: sample.totalPages,
      totalVolumes: sample.totalVolumes,
      syncStatus: sample.syncStatus,
    },
    toc: assignTocParents(
      sample.toc.map((t, idx) => ({
        id: `toc-${idx + 1}`,
        titleAr: t.titleAr,
        level: t.level ?? (t.titleAr.startsWith('فصل') ? 2 : 1),
        volumeNumber: t.volumeNumber,
        pageNumber: t.pageNumber,
      })),
    ),
    availablePageNumbers: mappedAllPages.map((p) => p.pageNumber),
    allPages: mappedAllPages,
    page: samplePage,
  };
}

export async function fetchAndCacheBookPage(
  slug: string,
  pageNumber: number,
  volumeNumber = 1,
  requestedEdition?: string,
): Promise<ReaderPageData | null> {
  const safePage = Math.max(1, Math.floor(pageNumber));
  const safeVolume = Math.max(1, Math.floor(volumeNumber));

  try {
    const dbBook = await loadDbBookBySlug(slug);
    if (!dbBook) return null;
    const editionCode = resolveEditionForBook(dbBook, requestedEdition);

    const [existing] = await db
      .select({
        id: maktabahPages.id,
        bookId: maktabahPages.bookId,
        volumeNumber: maktabahPages.volumeNumber,
        pageNumber: maktabahPages.pageNumber,
        bodyRawAr: maktabahPages.bodyRawAr,
        matanAr: maktabahPages.matanAr,
        syarahAr: maktabahPages.syarahAr,
        footnotesAr: maktabahPages.footnotesAr,
        bodyDiacritizedAr: maktabahPages.bodyDiacritizedAr,
        isCuratedLocal: maktabahPages.isCuratedLocal,
      })
      .from(maktabahPages)
      .where(
        and(
          eq(maktabahPages.bookId, dbBook.id),
          eq(maktabahPages.editionCode, editionCode),
          eq(maktabahPages.volumeNumber, safeVolume),
          eq(maktabahPages.pageNumber, safePage),
        ),
      )
      .limit(1);

    if (existing) {
      return {
        id: existing.id,
        bookId: existing.bookId,
        editionCode,
        volumeNumber: existing.volumeNumber,
        pageNumber: existing.pageNumber,
        bodyRawAr: existing.bodyRawAr,
        matanAr: existing.matanAr,
        syarahAr: existing.syarahAr ?? existing.bodyRawAr,
        footnotesAr: existing.footnotesAr,
        bodyDiacritizedAr: existing.bodyDiacritizedAr,
        citationText: buildAcademicCitation({
          authorNameLatin: dbBook.authorNameLatin,
          titleLatin: dbBook.titleLatin,
          volumeNumber: existing.volumeNumber,
          pageNumber: existing.pageNumber,
          editionInfo: dbBook.editionInfo,
        }),
        isCuratedLocal: existing.isCuratedLocal,
        cachedTranslationModern: null,
        cachedTranslationPesantren: null,
      };
    }

    return await readThroughSinglePage(dbBook, safeVolume, safePage, editionCode);
  } catch {
    return null;
  }
}

export interface BookPrintShellPayload {
  source: 'database' | 'fallback';
  book: CatalogBookCard;
  editionCode: EditionCode;
  volumeNumber: number;
  toc: ReaderTocItem[];
  cachedPageNumbers: number[];
}

/**
 * Ultra-fast DB-only shell for `/kitab/[slug]/cetak` (zero blocking upstream API fetches
 * during SSR so the browser renders immediately with a 0%->100% progress loader!).
 */
export async function getBookPrintShellData(
  slug: string,
  volumeNumber = 1,
  requestedEdition?: string,
): Promise<BookPrintShellPayload | null> {
  const safeVolume = Math.max(1, Math.floor(volumeNumber));

  try {
    const dbBook = await loadDbBookBySlug(slug);
    if (dbBook) {
      const editionCode = resolveEditionForBook(dbBook, requestedEdition);
      const [tocRows, pageNumRows] = await Promise.all([
        db
          .select({
            id: maktabahToc.id,
            parentId: maktabahToc.parentId,
            level: maktabahToc.level,
            titleAr: maktabahToc.titleAr,
            volumeNumber: maktabahToc.volumeNumber,
            pageNumber: maktabahToc.pageNumber,
          })
          .from(maktabahToc)
          .where(eq(maktabahToc.bookId, dbBook.id))
          .orderBy(asc(maktabahToc.sortOrder)),
        db
          .select({ pageNumber: maktabahPages.pageNumber })
          .from(maktabahPages)
          .where(
            and(
              eq(maktabahPages.bookId, dbBook.id),
              eq(maktabahPages.editionCode, editionCode),
              eq(maktabahPages.volumeNumber, safeVolume),
            ),
          )
          .orderBy(asc(maktabahPages.pageNumber)),
      ]);

      return {
        source: 'database',
        book: dbBook,
        editionCode,
        volumeNumber: safeVolume,
        toc: tocRows,
        cachedPageNumbers: pageNumRows.map((r) => r.pageNumber),
      };
    }
  } catch {
    // Fall back to sample catalog if DB is unavailable.
  }

  const sample = SAMPLE_MAKTABAH_BOOKS.find((b) => b.slug === slug);
  if (!sample) return null;
  const cat = MAKTABAH_CATEGORIES.find((c) => c.id === sample.categoryId);
  return {
    source: 'fallback',
    book: {
      id: sample.id,
      slug: sample.slug,
      shamelaBookId: sample.shamelaBookId,
      turathBookId: null,
      turathAuthorId: null,
      categoryId: sample.categoryId,
      categorySlug: cat?.slug ?? 'umum',
      categoryNameId: sample.categoryNameId,
      coverTheme: sample.coverTheme,
      titleAr: sample.titleAr,
      titleLatin: sample.titleLatin,
      authorNameAr: sample.authorNameAr,
      authorNameLatin: sample.authorNameLatin,
      editionInfo: sample.editionInfo,
      bookInfoAr: null,
      totalPages: sample.totalPages,
      totalVolumes: sample.totalVolumes,
      syncStatus: sample.syncStatus,
    },
    editionCode: 'cet1',
    volumeNumber: safeVolume,
    toc: assignTocParents(
      sample.toc.map((t, idx) => ({
        id: `toc-${idx + 1}`,
        titleAr: t.titleAr,
        level: t.level ?? (t.titleAr.startsWith('فصل') ? 2 : 1),
        volumeNumber: t.volumeNumber,
        pageNumber: t.pageNumber,
      })),
    ),
    cachedPageNumbers: sample.pages.map((p) => p.pageNumber),
  };
}

/**
 * Loads up to 120 already-cached pages for a book range in ONE single SQL query
 * (no upstream network call, no N+1 round trips).
 */
export async function getCachedPagesBatch(
  slug: string,
  volumeNumber: number,
  fromPage: number,
  toPage: number,
  requestedEdition?: string,
): Promise<ReaderPageData[]> {
  const safeVol = Math.max(1, Math.floor(volumeNumber));
  const safeFrom = Math.max(1, Math.floor(fromPage));
  const safeTo = Math.max(safeFrom, Math.min(safeFrom + 119, Math.floor(toPage)));

  try {
    const dbBook = await loadDbBookBySlug(slug);
    if (!dbBook) return [];
    const editionCode = resolveEditionForBook(dbBook, requestedEdition);

    const rows = await db
      .select({
        id: maktabahPages.id,
        bookId: maktabahPages.bookId,
        volumeNumber: maktabahPages.volumeNumber,
        pageNumber: maktabahPages.pageNumber,
        bodyRawAr: maktabahPages.bodyRawAr,
        matanAr: maktabahPages.matanAr,
        syarahAr: maktabahPages.syarahAr,
        footnotesAr: maktabahPages.footnotesAr,
        bodyDiacritizedAr: maktabahPages.bodyDiacritizedAr,
        isCuratedLocal: maktabahPages.isCuratedLocal,
      })
      .from(maktabahPages)
      .where(
        and(
          eq(maktabahPages.bookId, dbBook.id),
          eq(maktabahPages.editionCode, editionCode),
          eq(maktabahPages.volumeNumber, safeVol),
          gte(maktabahPages.pageNumber, safeFrom),
          lte(maktabahPages.pageNumber, safeTo),
        ),
      )
      .orderBy(asc(maktabahPages.pageNumber));

    return rows.map((r) => ({
      id: r.id,
      bookId: r.bookId,
      editionCode,
      volumeNumber: r.volumeNumber,
      pageNumber: r.pageNumber,
      bodyRawAr: r.bodyRawAr,
      matanAr: r.matanAr,
      syarahAr: r.syarahAr ?? r.bodyRawAr,
      footnotesAr: r.footnotesAr,
      bodyDiacritizedAr: r.bodyDiacritizedAr,
      citationText: buildAcademicCitation({
        authorNameLatin: dbBook.authorNameLatin,
        titleLatin: dbBook.titleLatin,
        volumeNumber: r.volumeNumber,
        pageNumber: r.pageNumber,
        editionInfo: dbBook.editionInfo,
      }),
      isCuratedLocal: r.isCuratedLocal,
      cachedTranslationModern: null,
      cachedTranslationPesantren: null,
    }));
  } catch {
    return [];
  }
}

export async function prefetchBookPages(
  slug: string,
  fromPage: number,
  volumeNumber = 1,
  requestedEdition?: string,
): Promise<{ prefetched: number[]; source: 'database' | 'noop' }> {
  try {
    const dbBook = await loadDbBookBySlug(slug);
    if (!dbBook || (!dbBook.shamelaBookId && !dbBook.turathBookId && !dbBook.ketabOnlineBookId)) {
      return { prefetched: [], source: 'noop' };
    }
    const editionCode = resolveEditionForBook(dbBook, requestedEdition);

    const targets = [fromPage + 1, fromPage + 2, fromPage + 3].filter(
      (p) => p <= Math.max(dbBook.totalPages, fromPage + 3),
    );
    const done: number[] = [];

    for (const p of targets) {
      const [exists] = await db
        .select({ id: maktabahPages.id })
        .from(maktabahPages)
        .where(
          and(
            eq(maktabahPages.bookId, dbBook.id),
            eq(maktabahPages.editionCode, editionCode),
            eq(maktabahPages.volumeNumber, volumeNumber),
            eq(maktabahPages.pageNumber, p),
          ),
        )
        .limit(1);
      if (exists) continue;
      const inserted = await readThroughSinglePage(dbBook, volumeNumber, p, editionCode);
      if (inserted) done.push(p);
    }

    return { prefetched: done, source: 'database' };
  } catch {
    return { prefetched: [], source: 'noop' };
  }
}
