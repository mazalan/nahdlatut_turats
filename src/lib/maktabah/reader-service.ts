import 'server-only';
import { randomUUID } from 'node:crypto';
import { and, asc, eq } from 'drizzle-orm';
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
  SAMPLE_MAKTABAH_BOOKS,
  type CoverTheme,
} from '@/lib/maktabah/categories';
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
  categoryId: string;
  categorySlug: string;
  categoryNameId: string;
  coverTheme: CoverTheme;
  titleAr: string;
  titleLatin: string;
  authorNameAr: string;
  authorNameLatin: string;
  editionInfo: string | null;
  totalPages: number;
  totalVolumes: number;
  syncStatus: 'partial' | 'syncing' | 'complete';
}

export interface ReaderPageData {
  id: string;
  bookId: string;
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
  toc: ReaderTocItem[];
  page: ReaderPageData | null;
  allPages: ReaderPageData[];
  availablePageNumbers: number[];
}

export async function getMaktabahCatalog(): Promise<{
  source: 'database' | 'fallback';
  categories: { id: string; slug: string; nameAr: string; nameId: string; coverTheme: CoverTheme }[];
  books: CatalogBookCard[];
}> {
  try {
    const [dbCats, dbBooks] = await Promise.all([
      db
        .select({
          id: maktabahCategories.id,
          slug: maktabahCategories.slug,
          nameAr: maktabahCategories.nameAr,
          nameId: maktabahCategories.nameId,
          coverTheme: maktabahCategories.coverTheme,
        })
        .from(maktabahCategories)
        .orderBy(asc(maktabahCategories.sortOrder)),
      db
        .select({
          id: maktabahBooks.id,
          slug: maktabahBooks.slug,
          shamelaBookId: maktabahBooks.shamelaBookId,
          turathBookId: maktabahBooks.turathBookId,
          categoryId: maktabahBooks.categoryId,
          categorySlug: maktabahCategories.slug,
          categoryNameId: maktabahCategories.nameId,
          coverTheme: maktabahCategories.coverTheme,
          titleAr: maktabahBooks.titleAr,
          titleLatin: maktabahBooks.titleLatin,
          authorNameAr: maktabahBooks.authorNameAr,
          authorNameLatin: maktabahBooks.authorNameLatin,
          editionInfo: maktabahBooks.editionInfo,
          totalPages: maktabahBooks.totalPages,
          totalVolumes: maktabahBooks.totalVolumes,
          syncStatus: maktabahBooks.syncStatus,
        })
        .from(maktabahBooks)
        .innerJoin(maktabahCategories, eq(maktabahBooks.categoryId, maktabahCategories.id))
        .where(eq(maktabahBooks.isPublished, true))
        .orderBy(asc(maktabahBooks.titleLatin)),
    ]);

    if (dbBooks.length === 0) {
      throw new Error('Use curated fallback books when DB catalog is empty');
    }

    return {
      source: 'database',
      categories: dbCats.length > 0 ? dbCats : MAKTABAH_CATEGORIES.map((c) => ({ ...c })),
      books: dbBooks,
    };
  } catch {
    const catMap = new Map(MAKTABAH_CATEGORIES.map((c) => [c.id, c]));
    return {
      source: 'fallback',
      categories: MAKTABAH_CATEGORIES.map((c) => ({
        id: c.id,
        slug: c.slug,
        nameAr: c.nameAr,
        nameId: c.nameId,
        coverTheme: c.coverTheme,
      })),
      books: SAMPLE_MAKTABAH_BOOKS.map((b) => {
        const cat = catMap.get(b.categoryId);
        return {
          id: b.id,
          slug: b.slug,
          shamelaBookId: b.shamelaBookId,
          turathBookId: null,
          categoryId: b.categoryId,
          categorySlug: cat?.slug ?? 'umum',
          categoryNameId: b.categoryNameId,
          coverTheme: b.coverTheme,
          titleAr: b.titleAr,
          titleLatin: b.titleLatin,
          authorNameAr: b.authorNameAr,
          authorNameLatin: b.authorNameLatin,
          editionInfo: b.editionInfo,
          totalPages: b.totalPages,
          totalVolumes: b.totalVolumes,
          syncStatus: b.syncStatus,
        };
      }),
    };
  }
}

async function readThroughSinglePage(
  book: CatalogBookCard,
  volumeNumber: number,
  pageNumber: number,
): Promise<ReaderPageData | null> {
  // Prefer Shamela when available (has cleanly separated footnotes), otherwise Turath.io `get_page`.
  let rawText: string | null = null;
  let footnotes: string | null = null;
  let upstreamPageId = String(pageNumber);
  let citationMarkdown: string | null = null;

  if (book.shamelaBookId) {
    const remote = await fetchShamelaPageWithFootnotes(book.shamelaBookId, pageNumber);
    if (remote?.body) {
      rawText = remote.body;
      footnotes = remote.footnotes ? cleanUpstreamKitabText(remote.footnotes) : null;
      upstreamPageId = String(remote.pageId);
      citationMarkdown = remote.citationMarkdown;
    }
  }

  if (!rawText && book.turathBookId) {
    const remote = await fetchTurathPage(book.turathBookId, pageNumber);
    if (remote?.text) {
      rawText = remote.text;
      upstreamPageId = String(remote.pageId);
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
        eq(maktabahPages.volumeNumber, volumeNumber),
        eq(maktabahPages.pageNumber, pageNumber),
      ),
    )
    .limit(1);

  return {
    id: persisted?.id ?? pageId,
    bookId: book.id,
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
  if (!dbBook.turathBookId) return { book: dbBook, toc: existingToc };
  const needsHierarchyUpgrade =
    existingToc.length > 0 && existingToc.every((t) => t.parentId === null && t.level === 1);
  if (existingToc.length > 0 && !needsHierarchyUpgrade && dbBook.totalPages > 1) {
    return { book: dbBook, toc: existingToc };
  }

  const meta = await fetchTurathBookMetadata(dbBook.turathBookId);
  if (!meta) return { book: dbBook, toc: existingToc };

  const nextTotalPages = Math.max(dbBook.totalPages, meta.maxHeadingPage);
  const shortEdition =
    dbBook.editionInfo ??
    meta.info
      ?.split('\n')
      .find((l) => l.startsWith('الناشر:') || l.startsWith('الطبعة:'))
      ?.slice(0, 140) ??
    null;

  await db
    .update(maktabahBooks)
    .set({
      totalPages: nextTotalPages,
      totalVolumes: Math.max(dbBook.totalVolumes, meta.totalVolumes),
      editionInfo: shortEdition,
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
      totalVolumes: Math.max(dbBook.totalVolumes, meta.totalVolumes),
      editionInfo: shortEdition,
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
      categoryId: maktabahBooks.categoryId,
      categorySlug: maktabahCategories.slug,
      categoryNameId: maktabahCategories.nameId,
      coverTheme: maktabahCategories.coverTheme,
      titleAr: maktabahBooks.titleAr,
      titleLatin: maktabahBooks.titleLatin,
      authorNameAr: maktabahBooks.authorNameAr,
      authorNameLatin: maktabahBooks.authorNameLatin,
      editionInfo: maktabahBooks.editionInfo,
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

export async function getBookWithReaderPage(
  slug: string,
  pageNumber = 1,
  volumeNumber = 1,
): Promise<BookReaderPayload | null> {
  const safePage = Math.max(1, Math.floor(pageNumber));
  const safeVolume = Math.max(1, Math.floor(volumeNumber));

  try {
    const rawDbBook = await loadDbBookBySlug(slug);

    if (rawDbBook) {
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
          targets.map((p) => readThroughSinglePage(dbBook, safeVolume, p)),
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
      categoryId: sample.categoryId,
      categorySlug: cat?.slug ?? 'umum',
      categoryNameId: sample.categoryNameId,
      coverTheme: sample.coverTheme,
      titleAr: sample.titleAr,
      titleLatin: sample.titleLatin,
      authorNameAr: sample.authorNameAr,
      authorNameLatin: sample.authorNameLatin,
      editionInfo: sample.editionInfo,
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
): Promise<ReaderPageData | null> {
  const safePage = Math.max(1, Math.floor(pageNumber));
  const safeVolume = Math.max(1, Math.floor(volumeNumber));

  try {
    const dbBook = await loadDbBookBySlug(slug);
    if (!dbBook) return null;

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
          eq(maktabahPages.volumeNumber, safeVolume),
          eq(maktabahPages.pageNumber, safePage),
        ),
      )
      .limit(1);

    if (existing) {
      return {
        id: existing.id,
        bookId: existing.bookId,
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

    return await readThroughSinglePage(dbBook, safeVolume, safePage);
  } catch {
    return null;
  }
}

export async function prefetchBookPages(
  slug: string,
  fromPage: number,
  volumeNumber = 1,
): Promise<{ prefetched: number[]; source: 'database' | 'noop' }> {
  try {
    const dbBook = await loadDbBookBySlug(slug);
    if (!dbBook || (!dbBook.shamelaBookId && !dbBook.turathBookId)) {
      return { prefetched: [], source: 'noop' };
    }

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
            eq(maktabahPages.volumeNumber, volumeNumber),
            eq(maktabahPages.pageNumber, p),
          ),
        )
        .limit(1);
      if (exists) continue;
      const inserted = await readThroughSinglePage(dbBook, volumeNumber, p);
      if (inserted) done.push(p);
    }

    return { prefetched: done, source: 'database' };
  } catch {
    return { prefetched: [], source: 'noop' };
  }
}
