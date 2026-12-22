import 'server-only';
import { eq, ilike } from 'drizzle-orm';
import { db } from '@/db';
import { maktabahBooks, maktabahPages } from '@/db/schema';
import { normalizeArabicSearch } from '@/lib/arabic';
import { isValidArabicCet3Book } from '@/lib/maktabah/cet3-filter';
import { getEditionShortLabel, type EditionCode } from '@/lib/maktabah/editions';
import { searchKetabOnlineBooks } from '@/lib/maktabah/ketab-online-client';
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
  editionCounts: Record<EditionCode | 'local', number>;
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
  limit = 18,
): Promise<FederatedSearchResponse> {
  const query = rawQuery.trim();
  const safeLimit = Math.min(30, Math.max(1, limit));
  const norm = normalizeArabicSearch(query);
  const cacheKey = `${scope}:${safeLimit}:${norm || query.toLowerCase()}`;

  const hit = searchCache.get(cacheKey);
  if (hit && hit.expiresAt > Date.now()) {
    return { ...hit.value, cached: true };
  }

  const perUpstream = Math.max(6, Math.ceil(safeLimit / 2));

  // Query ALL 4 sources in parallel: Local PG + Cet. 1 (Shamela) + Cet. 2 (Turath) + Cet. 3 (KetabOnline)
  const [localResult, cet1Result, cet2Result, cet3Result] = await Promise.allSettled([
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
        .limit(6);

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
    searchKetabOnlineBooks(query, 6),
  ]);

  const editionCounts: Record<EditionCode | 'local', number> = {
    local: 0,
    cet1: 0,
    cet2: 0,
    cet3: 0,
  };

  const merged: FederatedReferenceHit[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (item: FederatedReferenceHit): void => {
    const key = `${normalizeArabicSearch(item.bookTitleAr)}:${item.editionCode}:${item.pageNumber}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    merged.push(item);
    if (item.isLocalCached) editionCounts.local += 1;
    else editionCounts[item.editionCode] += 1;
  };

  if (localResult.status === 'fulfilled') {
    for (const row of localResult.value) pushUnique(row);
  }

  // Interleave Cet. 1 (Shamela) & Cet. 2 (Turath) so users see rich results from ALL editions immediately!
  const cet1Items = cet1Result.status === 'fulfilled' ? cet1Result.value : [];
  const cet2Items = cet2Result.status === 'fulfilled' ? cet2Result.value : [];
  const maxOnline = Math.max(cet1Items.length, cet2Items.length);

  for (let i = 0; i < maxOnline; i += 1) {
    const s = cet1Items[i];
    if (s) {
      pushUnique({
        id: `cet1-${s.bookId ?? 'x'}-${s.pageId ?? 1}`,
        editionCode: 'cet1',
        editionLabel: getEditionShortLabel('cet1'),
        isLocalCached: false,
        bookSlug: s.bookId ? `kitab-s-${s.bookId}` : null,
        bookRefId: s.bookId,
        bookTitleAr: s.bookTitleAr,
        authorNameAr: s.authorNameAr,
        volumeNumber: s.volumeNumber,
        pageNumber: s.pageId ?? s.printedPage ?? 1,
        snippetAr: s.snippetAr,
        citationAr: s.citationAr,
      });
    }
    const t = cet2Items[i];
    if (t) {
      pushUnique({
        id: `cet2-${t.bookId ?? 'x'}-${t.pageId ?? 1}`,
        editionCode: 'cet2',
        editionLabel: getEditionShortLabel('cet2'),
        isLocalCached: false,
        bookSlug: t.bookId ? `kitab-t-${t.bookId}` : null,
        bookRefId: t.bookId,
        bookTitleAr: t.bookTitleAr,
        authorNameAr: t.authorNameAr,
        volumeNumber: t.volumeNumber,
        pageNumber: t.pageId ?? t.printedPage ?? 1,
        snippetAr: t.snippetAr,
        citationAr: t.citationAr,
      });
    }
  }

  if (cet3Result.status === 'fulfilled') {
    for (const c of cet3Result.value) {
      if (
        !isValidArabicCet3Book({
          lang: 'ar',
          title: c.titleAr,
          authorName: c.authorNameAr,
          categoryNames: c.categoryNameAr ? [c.categoryNameAr] : [],
        })
      ) {
        continue;
      }
      pushUnique({
        id: `cet3-${c.id}`,
        editionCode: 'cet3',
        editionLabel: getEditionShortLabel('cet3'),
        isLocalCached: false,
        bookSlug: `kitab-c3-${c.id}`,
        bookRefId: c.id,
        bookTitleAr: c.titleAr,
        authorNameAr: c.authorNameAr,
        volumeNumber: c.totalVolumes > 1 ? 1 : null,
        pageNumber: 1,
        snippetAr: (c.infoAr ?? c.titleAr).slice(0, 320),
        citationAr: `${c.titleAr} — ${c.authorNameAr}`,
      });
    }
  }

  const finalHits = merged.slice(0, safeLimit);
  const result: FederatedSearchResponse = {
    query,
    scope,
    totalHits: finalHits.length,
    hits: finalHits,
    editionCounts,
    cached: false,
  };

  if (result.hits.length > 0) {
    searchCache.set(cacheKey, { value: result, expiresAt: Date.now() + CACHE_TTL_MS });
    pruneCache();
  }

  return result;
}
