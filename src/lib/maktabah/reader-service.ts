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
import { fetchShamelaPageWithFootnotes } from '@/lib/maktabah/mcp-client';
import { buildAcademicCitation, parseMatanAndSyarah } from '@/lib/maktabah/parser';

export interface CatalogBookCard {
  id: string;
  slug: string;
  shamelaBookId: number | null;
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
  if (!book.shamelaBookId) return null;

  const remote = await fetchShamelaPageWithFootnotes(book.shamelaBookId, pageNumber);
  if (!remote) return null;

  const parsed = parseMatanAndSyarah(remote.body);
  const pageId = `mpage-${randomUUID()}`;
  const citationText = buildAcademicCitation({
    authorNameLatin: book.authorNameLatin,
    titleLatin: book.titleLatin,
    volumeNumber,
    pageNumber,
    editionInfo: book.editionInfo,
  });

  // Persist permanently into local PostgreSQL (skip overwrite if curated locally).
  await db
    .insert(maktabahPages)
    .values({
      id: pageId,
      bookId: book.id,
      volumeNumber,
      pageNumber,
      shamelaPageId: String(remote.pageId),
      bodyRawAr: remote.body,
      matanAr: parsed.matanAr,
      syarahAr: parsed.syarahAr,
      footnotesAr: remote.footnotes,
      bodyNormalizedAr: normalizeArabicSearch(remote.body),
      citationMarkdown: remote.citationMarkdown ?? citationText,
      isCuratedLocal: false,
    })
    .onConflictDoNothing();

  return {
    id: pageId,
    bookId: book.id,
    volumeNumber,
    pageNumber,
    bodyRawAr: remote.body,
    matanAr: parsed.matanAr,
    syarahAr: parsed.syarahAr,
    footnotesAr: remote.footnotes,
    bodyDiacritizedAr: null,
    citationText,
    isCuratedLocal: false,
    cachedTranslationModern: null,
    cachedTranslationPesantren: null,
  };
}

export async function getBookWithReaderPage(
  slug: string,
  pageNumber = 1,
  volumeNumber = 1,
): Promise<BookReaderPayload | null> {
  const safePage = Math.max(1, Math.floor(pageNumber));
  const safeVolume = Math.max(1, Math.floor(volumeNumber));

  try {
    const [dbBook] = await db
      .select({
        id: maktabahBooks.id,
        slug: maktabahBooks.slug,
        shamelaBookId: maktabahBooks.shamelaBookId,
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

    if (dbBook) {
      const [tocRows, existingPageRows, pageNumRows] = await Promise.all([
        db
          .select({
            id: maktabahToc.id,
            titleAr: maktabahToc.titleAr,
            volumeNumber: maktabahToc.volumeNumber,
            pageNumber: maktabahToc.pageNumber,
          })
          .from(maktabahToc)
          .where(eq(maktabahToc.bookId, dbBook.id))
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
            citationMarkdown: maktabahPages.citationMarkdown,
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
          .limit(1),
        db
          .select({ pageNumber: maktabahPages.pageNumber })
          .from(maktabahPages)
          .where(and(eq(maktabahPages.bookId, dbBook.id), eq(maktabahPages.volumeNumber, safeVolume)))
          .orderBy(asc(maktabahPages.pageNumber)),
      ]);

      const localPage = existingPageRows[0];
      if (localPage) {
        const [transRows, siblingRows] = await Promise.all([
          db
            .select({
              style: maktabahTranslations.style,
              translatedText: maktabahTranslations.translatedText,
            })
            .from(maktabahTranslations)
            .where(eq(maktabahTranslations.pageId, localPage.id)),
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
            .where(and(eq(maktabahPages.bookId, dbBook.id), eq(maktabahPages.volumeNumber, safeVolume)))
            .orderBy(asc(maktabahPages.pageNumber))
            .limit(40),
        ]);

        const modern = transRows.find((t) => t.style === 'modern_id')?.translatedText ?? null;
        const pesantren =
          transRows.find((t) => t.style === 'tahqiq_pesantren')?.translatedText ?? null;

        const mappedSiblings: ReaderPageData[] = siblingRows.map((sp) => ({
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
          cachedTranslationModern: sp.id === localPage.id ? modern : null,
          cachedTranslationPesantren: sp.id === localPage.id ? pesantren : null,
        }));

        const currentMapped = mappedSiblings.find((p) => p.id === localPage.id) ?? {
          id: localPage.id,
          bookId: localPage.bookId,
          volumeNumber: localPage.volumeNumber,
          pageNumber: localPage.pageNumber,
          bodyRawAr: localPage.bodyRawAr,
          matanAr: localPage.matanAr,
          syarahAr: localPage.syarahAr ?? localPage.bodyRawAr,
          footnotesAr: localPage.footnotesAr,
          bodyDiacritizedAr: localPage.bodyDiacritizedAr,
          citationText: buildAcademicCitation({
            authorNameLatin: dbBook.authorNameLatin,
            titleLatin: dbBook.titleLatin,
            volumeNumber: localPage.volumeNumber,
            pageNumber: localPage.pageNumber,
            editionInfo: dbBook.editionInfo,
          }),
          isCuratedLocal: localPage.isCuratedLocal,
          cachedTranslationModern: modern,
          cachedTranslationPesantren: pesantren,
        };

        return {
          source: 'database',
          book: dbBook,
          toc: tocRows,
          availablePageNumbers: pageNumRows.map((p) => p.pageNumber),
          allPages: mappedSiblings,
          page: currentMapped,
        };
      }

      // Read-Through on cache miss: pull target page from MCP & store permanently in PG.
      const fetched = await readThroughSinglePage(dbBook, safeVolume, safePage);
      return {
        source: 'database',
        book: dbBook,
        toc: tocRows,
        availablePageNumbers: pageNumRows.map((p) => p.pageNumber),
        allPages: fetched ? [fetched] : [],
        page: fetched,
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
    toc: sample.toc.map((t, idx) => ({
      id: `toc-${idx + 1}`,
      titleAr: t.titleAr,
      volumeNumber: t.volumeNumber,
      pageNumber: t.pageNumber,
    })),
    availablePageNumbers: mappedAllPages.map((p) => p.pageNumber),
    allPages: mappedAllPages,
    page: samplePage,
  };
}

export async function prefetchBookPages(
  slug: string,
  fromPage: number,
  volumeNumber = 1,
): Promise<{ prefetched: number[]; source: 'database' | 'noop' }> {
  try {
    const [dbBook] = await db
      .select({
        id: maktabahBooks.id,
        slug: maktabahBooks.slug,
        shamelaBookId: maktabahBooks.shamelaBookId,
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

    if (!dbBook || !dbBook.shamelaBookId) {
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
