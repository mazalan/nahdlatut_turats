import 'server-only';
import { eq, ilike, or } from 'drizzle-orm';
import { db } from '@/db';
import { maktabahBooks, maktabahPages, ulama } from '@/db/schema';
import { normalizeArabicSearch } from '@/lib/arabic';
import {
  fetchShamelaPageWithFootnotes,
  fetchTurathPage,
  searchShamelaForTahqiq,
  searchTurathForTahqiq,
  type TahqiqCorpusScope,
  type TahqiqSourceMatch,
} from '@/lib/maktabah/mcp-client';

function escapeLike(raw: string): string {
  return raw.replace(/[\\%_]/g, '\\$&');
}

export async function verifyClaimAgainstCorpus(input: {
  query: string;
  scope?: TahqiqCorpusScope;
}): Promise<{
  query: string;
  normalizedQuery: string;
  verified: boolean;
  sources: TahqiqSourceMatch[];
  providerCounts: { shamela: number; turath: number; local: number };
}> {
  const query = input.query.trim();
  const scope = input.scope ?? 'all';
  const normalizedQuery = normalizeArabicSearch(query);

  if (!query) {
    return {
      query: '',
      normalizedQuery: '',
      verified: false,
      sources: [],
      providerCounts: { shamela: 0, turath: 0, local: 0 },
    };
  }

  const [shamelaHits, turathHits, localHits] = await Promise.all([
    searchShamelaForTahqiq(query, scope, 5).catch(() => [] as TahqiqSourceMatch[]),
    searchTurathForTahqiq(query, 5).catch(() => [] as TahqiqSourceMatch[]),
    searchLocalCorpusForTahqiq(query, normalizedQuery, scope).catch(() => [] as TahqiqSourceMatch[]),
  ]);

  // Deduplicate by provider+bookTitle+page
  const seen = new Set<string>();
  const merged: TahqiqSourceMatch[] = [];
  for (const item of [...localHits, ...shamelaHits, ...turathHits]) {
    const key = `${item.provider}:${item.bookTitleAr}:${item.printedPage ?? item.pageId ?? 0}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }

  return {
    query,
    normalizedQuery,
    verified: merged.length > 0,
    sources: merged.slice(0, 12),
    providerCounts: {
      shamela: shamelaHits.length,
      turath: turathHits.length,
      local: localHits.length,
    },
  };
}

async function searchLocalCorpusForTahqiq(
  rawQuery: string,
  normalized: string,
  scope: TahqiqCorpusScope,
): Promise<TahqiqSourceMatch[]> {
  const out: TahqiqSourceMatch[] = [];
  const pattern = `%${escapeLike(normalized || rawQuery)}%`;

  if (scope === 'tarajim') {
    const uRows = await db
      .select({
        slug: ulama.slug,
        fullName: ulama.fullName,
        arabicName: ulama.arabicName,
        epithet: ulama.epithet,
        hijriSpan: ulama.hijriSpan,
      })
      .from(ulama)
      .where(
        or(
          ilike(ulama.arabicNormalized, pattern),
          ilike(ulama.fullName, `%${escapeLike(rawQuery)}%`),
        ),
      )
      .limit(4);

    for (const u of uRows) {
      out.push({
        provider: 'local',
        bookId: null,
        pageId: null,
        bookSlug: `/ulama/${u.slug}`,
        bookTitleAr: u.arabicName || u.fullName,
        authorNameAr: u.epithet ?? 'Direktori Ulama Nusantara',
        volumeNumber: null,
        printedPage: null,
        snippetAr: `${u.fullName}${u.hijriSpan ? ` (${u.hijriSpan})` : ''}${u.epithet ? ` — ${u.epithet}` : ''}`,
        citationAr: `تراجم علماء نوسانتارا: ${u.arabicName || u.fullName}`,
      });
    }
  }

  const pageRows = await db
    .select({
      bookSlug: maktabahBooks.slug,
      bookTitleAr: maktabahBooks.titleAr,
      authorNameAr: maktabahBooks.authorNameAr,
      volumeNumber: maktabahPages.volumeNumber,
      pageNumber: maktabahPages.pageNumber,
      syarahAr: maktabahPages.syarahAr,
      bodyRawAr: maktabahPages.bodyRawAr,
    })
    .from(maktabahPages)
    .innerJoin(maktabahBooks, eq(maktabahPages.bookId, maktabahBooks.id))
    .where(ilike(maktabahPages.bodyNormalizedAr, pattern))
    .limit(4);

  for (const r of pageRows) {
    const snippet = (r.syarahAr ?? r.bodyRawAr).replace(/\s+/g, ' ').trim().slice(0, 400);
    out.push({
      provider: 'local',
      bookId: null,
      pageId: r.pageNumber,
      bookSlug: r.bookSlug,
      bookTitleAr: r.bookTitleAr,
      authorNameAr: r.authorNameAr,
      volumeNumber: r.volumeNumber,
      printedPage: r.pageNumber,
      snippetAr: snippet,
      citationAr: `${r.bookTitleAr}، ج ${r.volumeNumber}، ص ${r.pageNumber}`,
    });
  }

  return out;
}

export async function openSourcePageForInspection(input: {
  provider: 'shamela' | 'turath' | 'local';
  bookId?: number | null;
  pageId?: number | null;
  bookSlug?: string | null;
}): Promise<{
  title: string;
  bodyAr: string;
  footnotesAr: string | null;
  citationAr: string;
} | null> {
  if (input.provider === 'shamela' && input.bookId && input.pageId) {
    const res = await fetchShamelaPageWithFootnotes(input.bookId, input.pageId);
    if (!res) return null;
    return {
      title: `Shamela #${res.bookId} · ص ${res.pageId}`,
      bodyAr: res.body,
      footnotesAr: res.footnotes,
      citationAr: res.citationMarkdown ?? `المكتبة الشاملة، كتاب ${res.bookId}، ص ${res.pageId}`,
    };
  }

  if (input.provider === 'turath' && input.bookId && input.pageId) {
    const res = await fetchTurathPage(input.bookId, input.pageId);
    if (!res) return null;
    return {
      title: res.bookName ?? `Turath #${res.bookId}`,
      bodyAr: res.text,
      footnotesAr: null,
      citationAr: `${res.bookName ?? 'تراث'}، ج ${res.volumeNumber}، ص ${res.printedPage ?? res.pageId}`,
    };
  }

  if (input.provider === 'local' && input.bookSlug && input.pageId) {
    const [row] = await db
      .select({
        titleAr: maktabahBooks.titleAr,
        volumeNumber: maktabahPages.volumeNumber,
        pageNumber: maktabahPages.pageNumber,
        syarahAr: maktabahPages.syarahAr,
        bodyRawAr: maktabahPages.bodyRawAr,
        footnotesAr: maktabahPages.footnotesAr,
      })
      .from(maktabahPages)
      .innerJoin(maktabahBooks, eq(maktabahPages.bookId, maktabahBooks.id))
      .where(eq(maktabahBooks.slug, input.bookSlug))
      .limit(1);

    if (!row) return null;
    return {
      title: row.titleAr,
      bodyAr: row.syarahAr ?? row.bodyRawAr,
      footnotesAr: row.footnotesAr,
      citationAr: `${row.titleAr}، ج ${row.volumeNumber}، ص ${row.pageNumber}`,
    };
  }

  return null;
}
