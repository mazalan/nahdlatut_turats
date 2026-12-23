import 'server-only';
import {
  getBookIndex,
  getBookInfo,
  getBooks,
  splitPageFootnotes,
  stripHtmlTags,
  type IndexItem,
} from 'ketab-online-sdk';

const CET3_API_BASE = 'https://backend.ketabonline.com/api/v2';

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

const pageIdsCache = new Map<number, { ids: number[]; expiresAt: number }>();
const pageIdsInFlight = new Map<number, Promise<number[]>>();
const PAGE_IDS_TTL_MS = 1000 * 60 * 30;

async function getBookPageIds(bookId: number): Promise<number[]> {
  const now = Date.now();
  const cached = pageIdsCache.get(bookId);
  if (cached && cached.expiresAt > now) {
    return cached.ids;
  }

  const inflight = pageIdsInFlight.get(bookId);
  if (inflight) return inflight;

  const task = (async (): Promise<number[]> => {
    try {
      const res = await fetch(`${CET3_API_BASE}/books/${bookId}/pages`, {
        headers: { 'User-Agent': 'NahdlatutTurats-Maktabah/1.0' },
        signal: AbortSignal.timeout(8_000),
      });
      if (!res.ok) return [];
      const json = (await res.json()) as { data?: unknown };
      const ids = Array.isArray(json.data)
        ? json.data.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
        : [];
      if (ids.length > 0) {
        if (pageIdsCache.size >= 100) {
          const oldest = pageIdsCache.keys().next().value;
          if (typeof oldest === 'number') pageIdsCache.delete(oldest);
        }
        pageIdsCache.set(bookId, { ids, expiresAt: Date.now() + PAGE_IDS_TTL_MS });
      }
      return ids;
    } catch {
      return [];
    } finally {
      pageIdsInFlight.delete(bookId);
    }
  })();

  pageIdsInFlight.set(bookId, task);
  return task;
}

/**
 * Fetches ONE single page directly from the live v2 JSON API (2-5 KB, ~250ms),
 * avoiding the SDK's dead `s2.ketabonline.com` zip CDN (Cloudflare 525/timeout).
 * Handles books whose first page ID starts above 1 (e.g. book #103169 starts at ID 2).
 */
export async function fetchKetabOnlinePage(
  bookId: number,
  pageNumber: number,
  volumeNumber = 1,
): Promise<KetabOnlinePagePayload | null> {
  try {
    const ids = await getBookPageIds(bookId);
    const resolvedId = ids.length > 0 ? ids[pageNumber - 1] : pageNumber;
    if (resolvedId === undefined) return null;

    const res = await fetch(`${CET3_API_BASE}/books/${bookId}/pages/${resolvedId}`, {
      headers: { 'User-Agent': 'NahdlatutTurats-Maktabah/1.0' },
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return null;

    const data = (await res.json()) as {
      id?: number;
      page?: number;
      content?: string;
      part?: { number?: number } | number;
    };
    const rawHtml = typeof data.content === 'string' ? data.content : '';
    if (!rawHtml.trim()) return null;

    const [mainPart, footnotesPart] = splitPageFootnotes(rawHtml);
    const rawBody = stripHtmlTags(mainPart || rawHtml).trim();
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
    console.warn(
      `[cet3] page fetch failed (#${bookId} p.${pageNumber}):`,
      err instanceof Error ? err.message : String(err),
    );
    return null;
  }
}
