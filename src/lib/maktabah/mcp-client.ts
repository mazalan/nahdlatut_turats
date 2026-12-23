import 'server-only';

interface McpRpcResponse<T> {
  result?: {
    content?: { type: string; text?: string }[];
    structuredContent?: T;
    isError?: boolean;
  };
  error?: { code: number; message: string };
}

export interface ShamelaPagePayload {
  bookId: number;
  pageId: number;
  body: string;
  footnotes: string | null;
  citationMarkdown: string | null;
}

export interface TurathPagePayload {
  bookId: number;
  pageId: number;
  printedPage: number | null;
  volumeNumber: number;
  text: string;
  headings: string[];
  bookName: string | null;
  authorName: string | null;
}

export interface TurathHeadingItem {
  title: string;
  level: number;
  page: number;
}

export interface TurathBookMetadata {
  bookId: number;
  authorId: number | null;
  name: string | null;
  info: string | null;
  catId: number | null;
  totalVolumes: number;
  headings: TurathHeadingItem[];
  maxHeadingPage: number;
}

export interface TurathAuthorDiscovery {
  id: number;
  name: string;
  death: number | null;
}

export interface UpstreamBookDiscovery {
  provider: 'shamela' | 'turath';
  shamelaBookId: number | null;
  turathBookId: number | null;
  turathAuthorId?: number | null;
  shamelaCategoryId: number | null;
  titleAr: string;
  authorNameAr: string;
  totalPages: number | null;
}

const SHAMELA_MCP_URL = process.env.SHAMELA_MCP_URL ?? 'https://mcp.shamela.ws';
const TURATH_MCP_URL = process.env.TURATH_MCP_URL ?? 'https://mcp.turath.io/mcp';
const TURATH_API_BASE = process.env.TURATH_API_BASE ?? 'https://api.turath.io';

async function callMcpTool<T>(
  endpoint: string,
  toolName: string,
  args: Record<string, unknown>,
  timeoutMs = 12_000,
): Promise<T | null> {
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        'User-Agent': 'NahdlatutTurats-Maktabah/1.0',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: Date.now(),
        method: 'tools/call',
        params: {
          name: toolName,
          arguments: args,
        },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) return null;

    const rawText = await res.text();
    const jsonLine = rawText.startsWith('data:')
      ? (rawText
          .split('\n')
          .find((l) => l.startsWith('data:'))
          ?.slice(5)
          .trim() ?? '')
      : rawText;

    if (!jsonLine) return null;
    const rpc = JSON.parse(jsonLine) as McpRpcResponse<T>;
    if (rpc.error || rpc.result?.isError) return null;

    if (rpc.result?.structuredContent) {
      return rpc.result.structuredContent;
    }

    const textBlock = rpc.result?.content?.find((c) => c.type === 'text' && c.text)?.text;
    if (!textBlock) return null;

    return JSON.parse(textBlock) as T;
  } catch {
    return null;
  }
}

export async function fetchShamelaPageWithFootnotes(
  bookId: number,
  pageId: number,
): Promise<ShamelaPagePayload | null> {
  const [bodyRes, footnoteRes] = await Promise.all([
    callMcpTool<{ text?: string; citation?: { markdown?: string } }>(
      SHAMELA_MCP_URL,
      'shamela_open',
      { book_id: bookId, page_id: pageId, field: 'body' },
    ),
    callMcpTool<{ text?: string }>(SHAMELA_MCP_URL, 'shamela_open', {
      book_id: bookId,
      page_id: pageId,
      field: 'footnotes',
    }),
  ]);

  if (!bodyRes?.text) return null;

  return {
    bookId,
    pageId,
    body: bodyRes.text,
    footnotes: footnoteRes?.text?.trim() || null,
    citationMarkdown: bodyRes.citation?.markdown ?? null,
  };
}

export async function fetchTurathPage(
  bookId: number,
  pageId: number,
): Promise<TurathPagePayload | null> {
  // Fast direct REST path (~230-450ms, zero JSON-RPC/SSE overhead, far more reliable than MCP wrapper).
  try {
    const directRes = await fetch(
      `${TURATH_API_BASE}/page?book_id=${encodeURIComponent(String(bookId))}&pg=${encodeURIComponent(String(pageId))}&ver=3`,
      {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'NahdlatutTurats-Maktabah/1.0',
        },
        signal: AbortSignal.timeout(6_000),
      },
    );
    if (directRes.ok) {
      const json = (await directRes.json()) as { meta?: string | Record<string, unknown>; text?: string };
      if (typeof json.text === 'string' && json.text.trim().length > 0) {
        let meta: {
          headings?: string[];
          page?: number;
          page_id?: number;
          vol?: string | number;
          book_name?: string;
          author_name?: string;
        } = {};
        if (typeof json.meta === 'string') {
          try {
            meta = JSON.parse(json.meta) as typeof meta;
          } catch {
            meta = {};
          }
        } else if (json.meta && typeof json.meta === 'object') {
          meta = json.meta as typeof meta;
        }
        const volNum = Number(meta.vol ?? 1);
        return {
          bookId,
          pageId: typeof meta.page_id === 'number' ? meta.page_id : pageId,
          printedPage: typeof meta.page === 'number' ? meta.page : null,
          volumeNumber: Number.isFinite(volNum) && volNum >= 1 ? Math.floor(volNum) : 1,
          text: json.text,
          headings: Array.isArray(meta.headings) ? meta.headings : [],
          bookName: meta.book_name ?? null,
          authorName: meta.author_name ?? null,
        };
      }
      // Valid 200 with empty text means page doesn't exist — return null fast without slow MCP fallback.
      return null;
    }
  } catch {
    // Fall through cleanly to MCP fallback below.
  }

  const res = await callMcpTool<{
    book_id?: number;
    page_id?: number;
    text?: string;
    meta?: {
      headings?: string[];
      page?: number;
      vol?: string | number;
      book_name?: string;
      author_name?: string;
    };
  }>(
    TURATH_MCP_URL,
    'get_page',
    {
      book_id: bookId,
      page_id: pageId,
    },
    7_000,
  );

  if (!res?.text || !res.text.trim()) return null;

  const volNum = Number(res.meta?.vol ?? 1);

  return {
    bookId: res.book_id ?? bookId,
    pageId: res.page_id ?? pageId,
    printedPage: typeof res.meta?.page === 'number' ? res.meta.page : null,
    volumeNumber: Number.isFinite(volNum) && volNum >= 1 ? Math.floor(volNum) : 1,
    text: res.text,
    headings: Array.isArray(res.meta?.headings) ? res.meta.headings : [],
    bookName: res.meta?.book_name ?? null,
    authorName: res.meta?.author_name ?? null,
  };
}

export async function fetchShamelaPagesBatch(
  bookId: number,
  pageIds: number[],
): Promise<ShamelaPagePayload[]> {
  const limited = pageIds.slice(0, 8);
  if (limited.length === 0) return [];

  const res = await callMcpTool<{
    sources?: {
      book_id?: number;
      page_id?: number;
      text?: string;
      citation?: { markdown?: string };
    }[];
  }>(
    SHAMELA_MCP_URL,
    'shamela_open_many',
    {
      pages: limited.map((page_id) => ({ book_id: bookId, page_id, field: 'body' })),
      context: 0,
      max_total_chars: 60_000,
    },
    18_000,
  );

  if (!res?.sources || !Array.isArray(res.sources)) return [];

  return res.sources
    .filter((s) => typeof s.page_id === 'number' && typeof s.text === 'string' && s.text.length > 0)
    .map((s) => ({
      bookId: s.book_id ?? bookId,
      pageId: s.page_id ?? 1,
      body: s.text ?? '',
      footnotes: null,
      citationMarkdown: s.citation?.markdown ?? null,
    }));
}

export async function discoverTurathBooks(
  query: string,
  limit = 20,
): Promise<UpstreamBookDiscovery[]> {
  const res = await callMcpTool<{
    books?: {
      id?: number;
      name?: string;
      author_id?: number;
      author_name?: string;
      cat_id?: number;
      page_count?: number;
    }[];
  }>(TURATH_MCP_URL, 'discover_turath', {
    kind: 'books',
    q: query.trim() || null,
    limit: Math.min(50, Math.max(1, limit)),
  });

  if (!res?.books || !Array.isArray(res.books)) return [];

  return res.books
    .filter((b) => typeof b.id === 'number' && typeof b.name === 'string' && b.name.length > 0)
    .map((b) => ({
      provider: 'turath' as const,
      shamelaBookId: null,
      turathBookId: b.id ?? null,
      turathAuthorId: typeof b.author_id === 'number' ? b.author_id : null,
      shamelaCategoryId: typeof b.cat_id === 'number' ? b.cat_id : null,
      titleAr: b.name ?? '',
      authorNameAr: b.author_name ?? 'مؤلف غير محدد',
      totalPages: typeof b.page_count === 'number' ? b.page_count : null,
    }));
}

export async function discoverTurathAuthors(
  query: string,
  limit = 50,
): Promise<TurathAuthorDiscovery[]> {
  const res = await callMcpTool<{
    authors?: {
      id?: number;
      name?: string;
      death?: number | string | null;
    }[];
  }>(TURATH_MCP_URL, 'discover_turath', {
    kind: 'authors',
    q: query.trim() || null,
    limit: Math.min(50, Math.max(1, limit)),
  });

  if (!res?.authors || !Array.isArray(res.authors)) return [];

  return res.authors
    .filter((a) => typeof a.id === 'number' && typeof a.name === 'string' && a.name.trim().length > 0)
    .map((a) => {
      const deathNum = typeof a.death === 'number' ? a.death : Number(a.death);
      return {
        id: a.id ?? 0,
        name: (a.name ?? '').trim(),
        death: Number.isFinite(deathNum) && deathNum > 0 ? Math.floor(deathNum) : null,
      };
    });
}

export async function searchShamelaBooks(
  query: string,
  categoryIds: number[] = [],
): Promise<UpstreamBookDiscovery[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const res = await callMcpTool<{
    books?: {
      book_id?: number;
      title?: string;
      author?: string;
      category_id?: number;
      page_count?: number;
    }[];
  }>(SHAMELA_MCP_URL, 'shamela_find', {
    keywords: [trimmed],
    category_ids: categoryIds.slice(0, 5),
    difficulty: 'easy',
  });

  if (!res?.books || !Array.isArray(res.books)) return [];

  return res.books
    .filter((b) => typeof b.book_id === 'number' && typeof b.title === 'string' && b.title.length > 0)
    .map((b) => ({
      provider: 'shamela' as const,
      shamelaBookId: b.book_id ?? null,
      turathBookId: null,
      shamelaCategoryId: typeof b.category_id === 'number' ? b.category_id : null,
      titleAr: b.title ?? '',
      authorNameAr: b.author ?? 'مؤلف غير محدد',
      totalPages: typeof b.page_count === 'number' ? b.page_count : null,
    }));
}

export async function fetchTurathBookMetadata(
  bookId: number,
): Promise<TurathBookMetadata | null> {
  // Fast direct REST path (~230ms) before falling back to MCP wrapper.
  try {
    const directRes = await fetch(
      `${TURATH_API_BASE}/book?id=${encodeURIComponent(String(bookId))}&include=indexes&ver=3`,
      {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'NahdlatutTurats-Maktabah/1.0',
        },
        signal: AbortSignal.timeout(6_000),
      },
    );
    if (directRes.ok) {
      const json = (await directRes.json()) as {
        meta?: { name?: string; author_id?: number; info?: string; info_long?: string; cat_id?: number };
        indexes?: {
          volumes?: string[];
          headings?: { title?: string; level?: number; page?: number }[];
        };
      };
      if (json?.meta) {
        const rawHeadings = Array.isArray(json.indexes?.headings) ? json.indexes.headings : [];
        const headings: TurathHeadingItem[] = rawHeadings
          .filter((h) => typeof h.title === 'string' && h.title.trim().length > 0)
          .map((h) => ({
            title: (h.title ?? '').trim(),
            level: typeof h.level === 'number' ? h.level : 1,
            page: Math.max(1, Number(h.page ?? 1) || 1),
          }));
        const maxHeadingPage = headings.reduce((max, h) => Math.max(max, h.page), 1);
        const volCount = Array.isArray(json.indexes?.volumes)
          ? Math.max(1, json.indexes.volumes.length)
          : 1;
        return {
          bookId,
          authorId: typeof json.meta.author_id === 'number' ? json.meta.author_id : null,
          name: json.meta.name ?? null,
          info: json.meta.info_long ?? json.meta.info ?? null,
          catId: typeof json.meta.cat_id === 'number' ? json.meta.cat_id : null,
          totalVolumes: volCount,
          headings,
          maxHeadingPage,
        };
      }
    }
  } catch {
    // Fall through cleanly to MCP fallback below.
  }

  const res = await callMcpTool<{
    book_id?: number;
    data?: {
      meta?: {
        name?: string;
        author_id?: number;
        info?: string;
        cat_id?: number;
      };
      indexes?: {
        volumes?: string[];
        headings?: { title?: string; level?: number; page?: number }[];
      };
    };
  }>(
    TURATH_MCP_URL,
    'get_book',
    {
      book_id: bookId,
      include_indexes: true,
    },
    7_000,
  );

  const data = res?.data;
  if (!data) return null;

  const rawHeadings = Array.isArray(data.indexes?.headings) ? data.indexes.headings : [];
  const headings: TurathHeadingItem[] = rawHeadings
    .filter((h) => typeof h.title === 'string' && h.title.trim().length > 0)
    .map((h) => ({
      title: (h.title ?? '').trim(),
      level: typeof h.level === 'number' ? h.level : 1,
      page: Math.max(1, Number(h.page ?? 1) || 1),
    }));

  const maxHeadingPage = headings.reduce((max, h) => Math.max(max, h.page), 1);
  const volCount = Array.isArray(data.indexes?.volumes) ? Math.max(1, data.indexes.volumes.length) : 1;

  return {
    bookId: res.book_id ?? bookId,
    authorId: typeof data.meta?.author_id === 'number' ? data.meta.author_id : null,
    name: data.meta?.name ?? null,
    info: data.meta?.info ?? null,
    catId: typeof data.meta?.cat_id === 'number' ? data.meta.cat_id : null,
    totalVolumes: volCount,
    headings,
    maxHeadingPage,
  };
}

export type TahqiqCorpusScope = 'all' | 'hadis' | 'tafsir' | 'fikih' | 'tarajim' | 'lughah';

export interface TahqiqSourceMatch {
  provider: 'shamela' | 'turath' | 'local';
  bookId: number | null;
  pageId: number | null;
  bookSlug: string | null;
  bookTitleAr: string;
  authorNameAr: string;
  volumeNumber: number | null;
  printedPage: number | null;
  snippetAr: string;
  citationAr: string;
}

const SHAMELA_SCOPE_CATS: Readonly<Record<TahqiqCorpusScope, number[]>> = {
  all: [],
  hadis: [6, 7, 8, 9, 10],
  tafsir: [3, 4],
  fikih: [11, 12, 14, 15, 16, 17, 18, 19, 22],
  tarajim: [25, 26, 27],
  lughah: [29, 30, 31],
};

function stripTagsQuick(raw: string): string {
  return raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function arabicDigitsToAscii(raw: string): string {
  return raw.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

function parseShamelaCitationMarkdown(md: string | undefined): {
  bookTitleAr: string | null;
  volumeNumber: number | null;
  printedPage: number | null;
} {
  if (!md) return { bookTitleAr: null, volumeNumber: null, printedPage: null };
  // Matches e.g. "[المدونة (١/ ٢٠٦)](https://shamela.ws/book/587/94)" or "[فتح الباري (٣)]"
  const bracketMatch = /\[([^\]]+)\]/.exec(md);
  const inside = bracketMatch?.[1]?.trim() ?? md.trim();
  const volPageMatch = /^(.*?)\s*\(\s*([0-9٠-٩]+)\s*\/\s*([0-9٠-٩]+)\s*\)\s*$/.exec(inside);
  if (volPageMatch) {
    const title = (volPageMatch[1] ?? '').trim() || null;
    const vol = Number(arabicDigitsToAscii(volPageMatch[2] ?? ''));
    const pg = Number(arabicDigitsToAscii(volPageMatch[3] ?? ''));
    return {
      bookTitleAr: title,
      volumeNumber: Number.isFinite(vol) && vol >= 1 ? Math.floor(vol) : null,
      printedPage: Number.isFinite(pg) && pg >= 1 ? Math.floor(pg) : null,
    };
  }
  const pageOnlyMatch = /^(.*?)\s*\(\s*([0-9٠-٩]+)\s*\)\s*$/.exec(inside);
  if (pageOnlyMatch) {
    const title = (pageOnlyMatch[1] ?? '').trim() || null;
    const pg = Number(arabicDigitsToAscii(pageOnlyMatch[2] ?? ''));
    return {
      bookTitleAr: title,
      volumeNumber: 1,
      printedPage: Number.isFinite(pg) && pg >= 1 ? Math.floor(pg) : null,
    };
  }
  return { bookTitleAr: inside || null, volumeNumber: null, printedPage: null };
}

export async function searchShamelaForTahqiq(
  query: string,
  scope: TahqiqCorpusScope = 'all',
  limit = 6,
): Promise<TahqiqSourceMatch[]> {
  const clean = query.trim();
  if (!clean) return [];

  const keywords = clean
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2)
    .slice(0, 6);
  if (keywords.length === 0) return [];

  interface ShamelaEvidenceSource {
    book_id?: number;
    page_id?: number;
    text?: string;
    citation?: { markdown?: string };
    title?: string;
    book_title?: string;
    author?: string;
    author_name?: string;
    volume?: number | string;
    page?: number | string;
    snippet?: string;
    excerpt?: string;
  }

  const categoryIds = SHAMELA_SCOPE_CATS[scope] ?? [];
  const res = await callMcpTool<{
    evidence?: { sources?: ShamelaEvidenceSource[] };
    results?: ShamelaEvidenceSource[];
    hits?: ShamelaEvidenceSource[];
    books?: {
      book_id?: number;
      title?: string;
      author?: string;
      pages?: { page_id?: number; page?: number; volume?: number; snippet?: string; text?: string }[];
    }[];
  }>(
    SHAMELA_MCP_URL,
    'shamela_find',
    {
      keywords,
      ...(categoryIds.length > 0 ? { category_ids: categoryIds } : {}),
      difficulty: 'easy',
    },
    14_000,
  );

  if (!res) return [];
  const out: TahqiqSourceMatch[] = [];

  const sourceRows: ShamelaEvidenceSource[] =
    res.evidence?.sources ?? res.results ?? res.hits ?? [];

  for (const r of sourceRows) {
    if (out.length >= limit) break;
    const parsedCite = parseShamelaCitationMarkdown(r.citation?.markdown);
    const bookTitleAr = (r.title ?? r.book_title ?? parsedCite.bookTitleAr ?? '').trim();
    const snippetAr = stripTagsQuick(r.snippet ?? r.text ?? r.excerpt ?? '');
    if (!bookTitleAr && !snippetAr) continue;
    const vol = r.volume ? Number(r.volume) || parsedCite.volumeNumber : parsedCite.volumeNumber;
    const pg = r.page
      ? Number(r.page) || parsedCite.printedPage
      : (parsedCite.printedPage ?? r.page_id ?? null);
    const authorNameAr = (r.author ?? r.author_name ?? '').trim() || 'مؤلف كتاب';
    out.push({
      provider: 'shamela',
      bookId: typeof r.book_id === 'number' ? r.book_id : null,
      pageId: typeof r.page_id === 'number' ? r.page_id : null,
      bookSlug: null,
      bookTitleAr: bookTitleAr || 'كتاب مرجعي',
      authorNameAr,
      volumeNumber: vol,
      printedPage: pg,
      snippetAr: snippetAr.slice(0, 420),
      citationAr: `${bookTitleAr || 'كتاب مرجعي'}${vol ? `، ج ${vol}` : ''}${pg ? `، ص ${pg}` : ''}`,
    });
  }

  if (out.length === 0 && Array.isArray(res.books)) {
    for (const b of res.books) {
      if (out.length >= limit) break;
      const firstPage = b.pages?.[0];
      const bookTitleAr = (b.title ?? '').trim();
      if (!bookTitleAr) continue;
      const vol = firstPage?.volume ?? null;
      const pg = firstPage?.page ?? firstPage?.page_id ?? null;
      out.push({
        provider: 'shamela',
        bookId: typeof b.book_id === 'number' ? b.book_id : null,
        pageId: typeof firstPage?.page_id === 'number' ? firstPage.page_id : 1,
        bookSlug: null,
        bookTitleAr,
        authorNameAr: (b.author ?? '').trim() || 'مؤلف كتاب',
        volumeNumber: vol,
        printedPage: pg,
        snippetAr: stripTagsQuick(firstPage?.snippet ?? firstPage?.text ?? bookTitleAr).slice(0, 420),
        citationAr: `${bookTitleAr}${vol ? `، ج ${vol}` : ''}${pg ? `، ص ${pg}` : ''}`,
      });
    }
  }

  return out;
}

export async function searchTurathForTahqiq(
  query: string,
  limit = 6,
): Promise<TahqiqSourceMatch[]> {
  const clean = query.trim();
  if (!clean) return [];

  const res = await callMcpTool<{
    count?: number;
    results?: {
      book_id?: number;
      page_id?: number;
      vol?: string | number;
      page?: number | string;
      text?: string;
      snip?: string;
      snippet?: string;
      meta?: {
        page_id?: number;
        vol?: string | number;
        page?: number | string;
        book_name?: string;
        author_name?: string;
        name?: string;
        author?: string;
      };
      book_name?: string;
      author_name?: string;
    }[];
    data?: {
      book_id?: number;
      page_id?: number;
      vol?: string | number;
      page?: number | string;
      text?: string;
      snip?: string;
      snippet?: string;
      meta?: {
        page_id?: number;
        vol?: string | number;
        page?: number | string;
        book_name?: string;
        author_name?: string;
        name?: string;
        author?: string;
      };
      book_name?: string;
      author_name?: string;
    }[];
  }>(
    TURATH_MCP_URL,
    'search_turath',
    {
      q: clean,
      limit,
    },
    14_000,
  );

  const items = res?.results ?? res?.data ?? [];
  if (!Array.isArray(items) || items.length === 0) return [];

  return items.slice(0, limit).map((item) => {
    const bookTitleAr = (item.meta?.book_name ?? item.meta?.name ?? item.book_name ?? 'كتاب تراثي').trim();
    const authorNameAr = (item.meta?.author_name ?? item.meta?.author ?? item.author_name ?? 'مؤلف').trim();
    const rawVol = item.meta?.vol ?? item.vol;
    const rawPg = item.meta?.page ?? item.page ?? item.meta?.page_id ?? item.page_id;
    const vol = rawVol ? Number(rawVol) || null : null;
    const pg = rawPg ? Number(rawPg) || null : null;
    const pageId = typeof item.meta?.page_id === 'number'
      ? item.meta.page_id
      : typeof item.page_id === 'number'
        ? item.page_id
        : 1;
    const snippetAr = stripTagsQuick(item.snip ?? item.text ?? item.snippet ?? '').slice(0, 420);
    return {
      provider: 'turath' as const,
      bookId: typeof item.book_id === 'number' ? item.book_id : null,
      pageId,
      bookSlug: null,
      bookTitleAr,
      authorNameAr,
      volumeNumber: vol,
      printedPage: pg,
      snippetAr,
      citationAr: `${bookTitleAr}${vol ? `، ج ${vol}` : ''}${pg ? `، ص ${pg}` : ''}`,
    };
  });
}
