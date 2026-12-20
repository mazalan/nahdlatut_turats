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
  }>(TURATH_MCP_URL, 'get_page', {
    book_id: bookId,
    page_id: pageId,
  });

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
  }>(TURATH_MCP_URL, 'get_book', {
    book_id: bookId,
    include_indexes: true,
  });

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
