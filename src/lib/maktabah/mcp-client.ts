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

export interface UpstreamBookDiscovery {
  provider: 'shamela' | 'turath';
  shamelaBookId: number | null;
  turathBookId: number | null;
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
  timeoutMs = 10_000,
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
      shamelaCategoryId: typeof b.cat_id === 'number' ? b.cat_id : null,
      titleAr: b.name ?? '',
      authorNameAr: b.author_name ?? 'مؤلف غير محدد',
      totalPages: typeof b.page_count === 'number' ? b.page_count : null,
    }));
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

export async function fetchTurathBookMetadata(bookId: number): Promise<{
  title?: string;
  author?: string;
  indexes?: unknown;
} | null> {
  return callMcpTool(TURATH_MCP_URL, 'get_book', {
    book_id: bookId,
    include_indexes: true,
  });
}
