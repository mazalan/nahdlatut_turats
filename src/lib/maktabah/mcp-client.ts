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
