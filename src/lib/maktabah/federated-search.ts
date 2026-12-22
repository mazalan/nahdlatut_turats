import 'server-only';
import { eq, ilike } from 'drizzle-orm';
import { db } from '@/db';
import { maktabahBooks, maktabahPages } from '@/db/schema';
import { normalizeArabicSearch } from '@/lib/arabic';
import { getEditionShortLabel, type EditionCode } from '@/lib/maktabah/editions';
import {
  searchShamelaForTahqiq,
  searchTurathForTahqiq,
  type TahqiqCorpusScope,
} from '@/lib/maktabah/mcp-client';
import { escapeLikePattern } from '@/lib/sql-like';

export interface FederatedReferenceHit {
  id: string;
  editionCode: EditionCode;
  editionLabel: string;
  isLocalCached: boolean;
  bookSlug: string | null;
  bookRefId: number | null;
  bookTitleAr: string;
  authorNameAr: string;
  volumeNumber: number | null;
  pageNumber: number;
  snippetAr: string;
  citationAr: string;
}

export interface FederatedSearchResponse {
  query: string;
  scope: TahqiqCorpusScope;
  totalHits: number;
  hits: FederatedReferenceHit[];
  cached: boolean;
}

const searchCache = new Map<string, { value: FederatedSearchResponse; expiresAt: number }>();
const CACHE_TTL_MS = 1000 * 60 * 10; // 10 minutes
const MAX_CACHE_ENTRIES = 120;

function pruneCache(): void {
  if (searchCache.size <= MAX_CACHE_ENTRIES) return;
  const now = Date.now();
  for (const [k, v] of searchCache) {
    if (v.expiresAt <= now) searchCache.delete(k);
  }
  while (searchCache.size > MAX_CACHE_ENTRIES) {
    const oldest = searchCache.keys().next().value;
    if (typeof oldest === 'string') searchCache.delete(oldest);
    else break;
  }
}

export async function searchFederatedReferences(
  rawQuery: string,
  scope: TahqiqCorpusScope = 'all',
  limit = 12,
): Promise<FederatedSearchResponse> {
  const query = rawQuery.trim();
  const safeLimit = Math.min(20, Math.max(1, limit));
  const norm = normalizeArabicSearch(query);
  const cacheKey = `${scope}:${safeLimit}:${norm || query.toLowerCase()}`;

  const hit = searchCache.get(cacheKey);
  if (hit && hit.expiresAt > Date.now()) {
    return { ...hit.value, cached: true };
  }

  const perUpstream = Math.max(4, Math.ceil(safeLimit / 2));

  const [localResult, cet1Result, cet2Result] = await Promise.allSettled([
    (async (): Promise<FederatedReferenceHit[]> => {
      if (!norm || norm.length < 2) return [];
      const pattern = `%${escapeLikePattern(norm)}%`;
      const rows = await db
        .select({
          pageId: maktabahPages.id,
          editionCode: maktabahPages.editionCode,
          volumeNumber: maktabahPages.volumeNumber,
          pageNumber: maktabahPages.pageNumber,
          bodyRawAr: maktabahPages.bodyRawAr,
          slug: maktabahBooks.slug,
          titleAr: maktabahBooks.titleAr,
          authorNameAr: maktabahBooks.authorNameAr,
        })
        .from(maktabahPages)
        .innerJoin(maktabahBooks, eq(maktabahPages.bookId, maktabahBooks.id))
        .where(ilike(maktabahPages.bodyNormalizedAr, pattern))
        .limit(Math.min(8, safeLimit));

      return rows.map((r) => {
        const code: EditionCode =
          r.editionCode === 'cet1' || r.editionCode === 'cet3' ? r.editionCode : 'cet2';
        const cleanBody = r.bodyRawAr.replace(/\s+/g, ' ').trim();
        return {
          id: `local-${r.pageId}`,
          editionCode: code,
          editionLabel: getEditionShortLabel(code),
          isLocalCached: true,
          bookSlug: r.slug,
          bookRefId: null,
          bookTitleAr: r.titleAr,
          authorNameAr: r.authorNameAr,
          volumeNumber: r.volumeNumber,
          pageNumber: r.pageNumber,
          snippetAr: cleanBody.slice(0, 340),
          citationAr: `${r.titleAr}${r.volumeNumber ? `، ج ${r.volumeNumber}` : ''}، ص ${r.pageNumber}`,
        };
      });
    })(),
    searchShamelaForTahqiq(query, scope, perUpstream),
    searchTurathForTahqiq(query, perUpstream),
  ]);

  const merged: FederatedReferenceHit[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (item: FederatedReferenceHit): void => {
    const key = `${normalizeArabicSearch(item.bookTitleAr)}:${item.editionCode}:${item.pageNumber}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    merged.push(item);
  };

  if (localResult.status === 'fulfilled') {
    for (const row of localResult.value) pushUnique(row);
  }

  if (cet2Result.status === 'fulfilled') {
    for (const row of cet2Result.value) {
      pushUnique({
        id: `cet2-${row.bookId ?? 'x'}-${row.pageId ?? 1}`,
        editionCode: 'cet2',
        editionLabel: getEditionShortLabel('cet2'),
        isLocalCached: false,
        bookSlug: row.bookId ? `kitab-t-${row.bookId}` : null,
        bookRefId: row.bookId,
        bookTitleAr: row.bookTitleAr,
        authorNameAr: row.authorNameAr,
        volumeNumber: row.volumeNumber,
        pageNumber: row.printedPage ?? row.pageId ?? 1,
        snippetAr: row.snippetAr,
        citationAr: row.citationAr,
      });
    }
  }

  if (cet1Result.status === 'fulfilled') {
    for (const row of cet1Result.value) {
      pushUnique({
        id: `cet1-${row.bookId ?? 'x'}-${row.pageId ?? 1}`,
        editionCode: 'cet1',
        editionLabel: getEditionShortLabel('cet1'),
        isLocalCached: false,
        bookSlug: row.bookId ? `kitab-s-${row.bookId}` : null,
        bookRefId: row.bookId,
        bookTitleAr: row.bookTitleAr,
        authorNameAr: row.authorNameAr,
        volumeNumber: row.volumeNumber,
        pageNumber: row.printedPage ?? row.pageId ?? 1,
        snippetAr: row.snippetAr,
        citationAr: row.citationAr,
      });
    }
  }

  const result: FederatedSearchResponse = {
    query,
    scope,
    totalHits: merged.length,
    hits: merged.slice(0, safeLimit),
    cached: false,
  };

  if (result.hits.length > 0) {
    searchCache.set(cacheKey, { value: result, expiresAt: Date.now() + CACHE_TTL_MS });
    pruneCache();
  }

  return result;
}
