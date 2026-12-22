import 'server-only';
import {
  getBookContents,
  getBookIndex,
  getBookInfo,
  getBooks,
  splitPageFootnotes,
  stripHtmlTags,
  type BookContents,
  type IndexItem,
  type Page,
} from 'ketab-online-sdk';

export interface KetabOnlineBookSummary {
  id: number;
  titleAr: string;
  authorNameAr: string;
  authorId: number | null;
  categoryNameAr: string | null;
  infoAr: string | null;
  totalPages: number | null;
  totalVolumes: number;
}

export interface KetabOnlineTocItem {
  title: string;
  level: number;
  page: number;
  volume: number;
}

export interface KetabOnlinePagePayload {
  bookId: number;
  pageNumber: number;
  volumeNumber: number;
  body: string;
  footnotes: string | null;
}

function cleanHighlightedTitle(raw: string): string {
  return stripHtmlTags(raw).replace(/\s+/g, ' ').trim();
}

export async function searchKetabOnlineBooks(
  query: string,
  limit = 20,
): Promise<KetabOnlineBookSummary[]> {
  try {
    const res = await getBooks({
      query: query.trim() || undefined,
      page: 1,
      limit: Math.min(50, Math.max(1, limit)),
    });
    if (!Array.isArray(res)) return [];
    return res
      .filter((b) => typeof b.id === 'number' && typeof b.title === 'string' && b.title.trim())
      .map((b) => {
        const firstAuthor = Array.isArray(b.authors) ? b.authors[0] : undefined;
        const firstCat = Array.isArray(b.categories) ? b.categories[0] : undefined;
        return {
          id: b.id,
          titleAr: cleanHighlightedTitle(b.title),
          authorNameAr: firstAuthor?.name?.trim() || 'مؤلف غير محدد',
          authorId: typeof firstAuthor?.id === 'number' ? firstAuthor.id : null,
          categoryNameAr: firstCat?.name?.trim() ?? null,
          infoAr: b.info?.trim() || b.description?.trim() || null,
          totalPages: typeof b.pages_count === 'number' && b.pages_count > 0 ? b.pages_count : null,
          totalVolumes:
            typeof b.parts_count === 'number' && b.parts_count > 0 ? b.parts_count : 1,
        };
      });
  } catch (err: unknown) {
    console.warn('[cet3] search failed:', err instanceof Error ? err.message : String(err));
    return [];
  }
}

export async function fetchKetabOnlineMetadata(bookId: number): Promise<{
  titleAr: string | null;
  infoAr: string | null;
  totalPages: number;
  totalVolumes: number;
  headings: KetabOnlineTocItem[];
} | null> {
  try {
    const [info, indexTree] = await Promise.all([
      getBookInfo(bookId),
      getBookIndex(bookId, { isRecursive: true }).catch(() => [] as IndexItem[]),
    ]);
    if (!info) return null;

    const headings: KetabOnlineTocItem[] = [];
    const walk = (nodes: IndexItem[], depth: number): void => {
      for (const n of nodes) {
        if (headings.length >= 600) return;
        const title = cleanHighlightedTitle(n.title ?? '');
        if (title) {
          const vol = Number(n.part_name ?? 1);
          headings.push({
            title,
            level: Math.max(1, Math.min(4, Number(n.title_level ?? depth) || depth)),
            page: Math.max(1, Number(n.page_id ?? n.page ?? 1) || 1),
            volume: Number.isFinite(vol) && vol >= 1 ? Math.floor(vol) : 1,
          });
        }
        if (Array.isArray(n.children) && n.children.length > 0) {
          walk(n.children, depth + 1);
        }
      }
    };
    if (Array.isArray(indexTree)) walk(indexTree, 1);

    return {
      titleAr: info.title ? cleanHighlightedTitle(info.title) : null,
      infoAr: info.info?.trim() || info.description?.trim() || null,
      totalPages: Math.max(1, Number(info.pages_count ?? 1) || 1),
      totalVolumes: Math.max(1, Number(info.parts_count ?? 1) || 1),
      headings,
    };
  } catch (err: unknown) {
    console.warn('[cet3] metadata fetch failed:', err instanceof Error ? err.message : String(err));
    return null;
  }
}

const contentsCache = new Map<number, { data: BookContents; expiresAt: number }>();
const inFlightContents = new Map<number, Promise<BookContents | null>>();
const failedContentsUntil = new Map<number, number>();
const CONTENTS_TTL_MS = 1000 * 60 * 10;
const FAILED_TTL_MS = 1000 * 60 * 2;
const CONTENTS_TIMEOUT_MS = 8_000;

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`timeout after ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function getCachedContents(bookId: number): Promise<BookContents | null> {
  const now = Date.now();
  const cached = contentsCache.get(bookId);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  // Negative cache: fail fast for 2m after a 504/timeout instead of hanging SSR for 70s.
  const failedUntil = failedContentsUntil.get(bookId) ?? 0;
  if (failedUntil > now) {
    return null;
  }

  // Coalesce concurrent requests for the same bookId into a single upstream call.
  const existingFlight = inFlightContents.get(bookId);
  if (existingFlight) {
    return existingFlight;
  }

  const task = (async (): Promise<BookContents | null> => {
    try {
      const contents = await withTimeout(getBookContents(bookId), CONTENTS_TIMEOUT_MS);
      if (!contents) {
        failedContentsUntil.set(bookId, Date.now() + FAILED_TTL_MS);
        return null;
      }
      if (contentsCache.size >= 12) {
        const oldestKey = contentsCache.keys().next().value;
        if (typeof oldestKey === 'number') contentsCache.delete(oldestKey);
      }
      failedContentsUntil.delete(bookId);
      contentsCache.set(bookId, { data: contents, expiresAt: Date.now() + CONTENTS_TTL_MS });
      return contents;
    } catch (err: unknown) {
      failedContentsUntil.set(bookId, Date.now() + FAILED_TTL_MS);
      console.warn(
        `[cet3] book #${bookId} contents unavailable (cached skip 2m):`,
        err instanceof Error ? err.message : String(err),
      );
      return null;
    } finally {
      inFlightContents.delete(bookId);
    }
  })();

  inFlightContents.set(bookId, task);
  return task;
}

export async function fetchKetabOnlinePage(
  bookId: number,
  pageNumber: number,
  volumeNumber = 1,
): Promise<KetabOnlinePagePayload | null> {
  try {
    const contents = await getCachedContents(bookId);
    const pages: Page[] = Array.isArray(contents?.pages) ? contents.pages : [];
    if (pages.length === 0) return null;

    const match =
      pages.find((p) => Number(p.id) === pageNumber || Number(p.page) === pageNumber) ??
      pages[pageNumber - 1];
    if (!match?.content) return null;

    const [mainPart, footnotesPart] = splitPageFootnotes(match.content);
    const rawBody = stripHtmlTags(mainPart || match.content).trim();
    const rawFootnotes = footnotesPart ? stripHtmlTags(footnotesPart).trim() : null;

    if (!rawBody) return null;

    return {
      bookId,
      pageNumber,
      volumeNumber: Math.max(1, volumeNumber),
      body: rawBody,
      footnotes: rawFootnotes || null,
    };
  } catch (err: unknown) {
    console.warn('[cet3] page fetch failed:', err instanceof Error ? err.message : String(err));
    return null;
  }
}
