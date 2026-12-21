export interface ExtractedChatCompletion {
  text: string;
  reasoning: string | null;
  refusal: string | null;
  finishReason: string | null;
  promptTokens: number;
  completionTokens: number;
  usedReasoningFallback: boolean;
}

interface ContentPartLike {
  type?: unknown;
  text?: unknown;
  content?: unknown;
}

interface MessageLike {
  content?: unknown;
  reasoning_content?: unknown;
  reasoning?: unknown;
  thinking?: unknown;
  refusal?: unknown;
}

interface ChoiceLike {
  message?: MessageLike;
  text?: unknown;
  finish_reason?: unknown;
}

interface UsageLike {
  prompt_tokens?: unknown;
  completion_tokens?: unknown;
}

interface CompletionPayloadLike {
  choices?: unknown;
  usage?: UsageLike;
  error?: { message?: unknown };
}

function normalizeStringPart(value: unknown): string {
  if (typeof value === 'string') return value;
  if (!Array.isArray(value)) return '';

  const chunks: string[] = [];
  for (const item of value) {
    if (typeof item === 'string') {
      chunks.push(item);
      continue;
    }
    if (item && typeof item === 'object') {
      const part = item as ContentPartLike;
      const partType = typeof part.type === 'string' ? part.type.toLowerCase() : '';
      if (partType === 'reasoning' || partType === 'thinking') {
        continue;
      }
      if (typeof part.text === 'string') {
        chunks.push(part.text);
      } else if (typeof part.content === 'string') {
        chunks.push(part.content);
      }
    }
  }
  return chunks.join('');
}

function extractReasoningFromContentParts(value: unknown): string {
  if (!Array.isArray(value)) return '';
  const chunks: string[] = [];
  for (const item of value) {
    if (item && typeof item === 'object') {
      const part = item as ContentPartLike;
      const partType = typeof part.type === 'string' ? part.type.toLowerCase() : '';
      if (partType === 'reasoning' || partType === 'thinking') {
        if (typeof part.text === 'string') chunks.push(part.text);
        else if (typeof part.content === 'string') chunks.push(part.content);
      }
    }
  }
  return chunks.join('').trim();
}

/**
 * Strips inline `<think>...</think>` or `<thought>...</thought>` blocks emitted
 * by reasoning models (e.g. MiniMax, DeepSeek, Qwen) when an answer follows them.
 */
export function stripThinkTags(raw: string): { cleaned: string; inlineReasoning: string | null } {
  const thinkRegex = /<(?:think|thought)>([\s\S]*?)<\/(?:think|thought)>/gi;
  const extracted: string[] = [];
  let match: RegExpExecArray | null = thinkRegex.exec(raw);
  while (match !== null) {
    const inner = match[1]?.trim();
    if (inner) extracted.push(inner);
    match = thinkRegex.exec(raw);
  }

  let cleaned = raw.replace(thinkRegex, '').trim();

  // Handle truncated unclosed `<think>...` when max_tokens cut off mid-thought
  const unclosedIdx = cleaned.search(/<(?:think|thought)>/i);
  if (unclosedIdx !== -1) {
    const before = cleaned.slice(0, unclosedIdx).trim();
    const after = cleaned
      .slice(unclosedIdx)
      .replace(/^<(?:think|thought)>/i, '')
      .trim();
    if (after) extracted.push(after);
    cleaned = before;
  }

  return {
    cleaned,
    inlineReasoning: extracted.length > 0 ? extracted.join('\n').trim() : null,
  };
}

export function extractChatCompletionText(
  payload: unknown,
  options?: { allowReasoningFallback?: boolean },
): ExtractedChatCompletion {
  const data = (payload && typeof payload === 'object' ? payload : {}) as CompletionPayloadLike;
  const choices = Array.isArray(data.choices) ? (data.choices as ChoiceLike[]) : [];
  const firstChoice = choices[0];
  const msg = firstChoice?.message;

  const finishReason =
    typeof firstChoice?.finish_reason === 'string' ? firstChoice.finish_reason : null;
  const refusal =
    typeof msg?.refusal === 'string' && msg.refusal.trim().length > 0 ? msg.refusal.trim() : null;

  const rawContent =
    normalizeStringPart(msg?.content) || (typeof firstChoice?.text === 'string' ? firstChoice.text : '');
  const { cleaned, inlineReasoning } = stripThinkTags(rawContent);

  const explicitReasoning = [
    typeof msg?.reasoning_content === 'string' ? msg.reasoning_content.trim() : '',
    typeof msg?.reasoning === 'string' ? msg.reasoning.trim() : '',
    typeof msg?.thinking === 'string' ? msg.thinking.trim() : '',
    extractReasoningFromContentParts(msg?.content),
    inlineReasoning ?? '',
  ]
    .filter((s) => s.length > 0)
    .join('\n')
    .trim();

  const reasoning = explicitReasoning.length > 0 ? explicitReasoning : null;

  const promptTokens =
    typeof data.usage?.prompt_tokens === 'number' && Number.isFinite(data.usage.prompt_tokens)
      ? Math.max(0, Math.floor(data.usage.prompt_tokens))
      : 0;
  const completionTokens =
    typeof data.usage?.completion_tokens === 'number' &&
    Number.isFinite(data.usage.completion_tokens)
      ? Math.max(0, Math.floor(data.usage.completion_tokens))
      : 0;

  if (cleaned.length > 0) {
    return {
      text: cleaned,
      reasoning,
      refusal,
      finishReason,
      promptTokens,
      completionTokens,
      usedReasoningFallback: false,
    };
  }

  if (options?.allowReasoningFallback && reasoning) {
    return {
      text: reasoning,
      reasoning,
      refusal,
      finishReason,
      promptTokens,
      completionTokens,
      usedReasoningFallback: true,
    };
  }

  return {
    text: '',
    reasoning,
    refusal,
    finishReason,
    promptTokens,
    completionTokens,
    usedReasoningFallback: false,
  };
}

export function buildEmptyAiResponseError(extracted: ExtractedChatCompletion): string {
  if (extracted.refusal) {
    return `Model AI menolak permintaan: ${extracted.refusal.slice(0, 180)}`;
  }
  if (extracted.reasoning && extracted.finishReason === 'length') {
    return 'Model reasoning menghabiskan batas max_tokens saat berpikir sebelum menulis jawaban akhir. Naikkan "Maks Token / Request" pada profil AI (disarankan 8192–16384).';
  }
  if (extracted.reasoning) {
    return 'Model hanya mengembalikan teks penalaran (reasoning_content) tanpa isi jawaban akhir pada message.content.';
  }
  if (extracted.finishReason === 'content_filter') {
    return 'Respons diblokir oleh filter keamanan provider AI (content_filter).';
  }
  return 'Provider AI tidak mengembalikan teks hasil.';
}

export const AI_TOKEN_FLOORS = {
  text: 4096,
  visionOcr: 8192,
  maxEscalated: 32_768,
  maxConfigured: 65_536,
} as const;

export function computeSafeTokenBudget(
  configuredTokens: number,
  floor: number,
  hardCap: number = AI_TOKEN_FLOORS.maxConfigured,
): number {
  const safeConfigured =
    Number.isFinite(configuredTokens) && configuredTokens > 0 ? Math.floor(configuredTokens) : floor;
  return Math.min(Math.max(safeConfigured, floor), hardCap);
}

export function computeEscalatedTokenBudget(
  previousTokens: number,
  minEscalated: number,
  hardCap: number = AI_TOKEN_FLOORS.maxEscalated,
): number | null {
  if (previousTokens >= hardCap) return null;
  const next = Math.min(Math.max(previousTokens * 2, minEscalated), hardCap);
  return next > previousTokens ? next : null;
}

interface SseDeltaLike {
  content?: unknown;
  reasoning_content?: unknown;
  reasoning?: unknown;
  thinking?: unknown;
  refusal?: unknown;
}

interface SseChoiceLike {
  delta?: SseDeltaLike;
  message?: MessageLike;
  finish_reason?: unknown;
}

interface SseChunkLike {
  choices?: unknown;
  usage?: UsageLike;
}

export interface SseAccumulator {
  contentParts: string[];
  reasoningParts: string[];
  refusalParts: string[];
  finishReason: string | null;
  promptTokens: number;
  completionTokens: number;
}

export function createSseAccumulator(): SseAccumulator {
  return {
    contentParts: [],
    reasoningParts: [],
    refusalParts: [],
    finishReason: null,
    promptTokens: 0,
    completionTokens: 0,
  };
}

export function feedSseDataLine(acc: SseAccumulator, rawLine: string): boolean {
  const line = rawLine.trim();
  if (!line.startsWith('data:')) return false;
  const payload = line.slice(5).trim();
  if (!payload || payload === '[DONE]') return payload === '[DONE]';

  let parsed: SseChunkLike;
  try {
    parsed = JSON.parse(payload) as SseChunkLike;
  } catch {
    return false;
  }

  if (parsed.usage) {
    if (typeof parsed.usage.prompt_tokens === 'number' && Number.isFinite(parsed.usage.prompt_tokens)) {
      acc.promptTokens = Math.max(0, Math.floor(parsed.usage.prompt_tokens));
    }
    if (
      typeof parsed.usage.completion_tokens === 'number' &&
      Number.isFinite(parsed.usage.completion_tokens)
    ) {
      acc.completionTokens = Math.max(0, Math.floor(parsed.usage.completion_tokens));
    }
  }

  const choices = Array.isArray(parsed.choices) ? (parsed.choices as SseChoiceLike[]) : [];
  const first = choices[0];
  if (!first) return false;

  if (typeof first.finish_reason === 'string' && first.finish_reason.length > 0) {
    acc.finishReason = first.finish_reason;
  }

  const delta = first.delta;
  if (delta) {
    const contentText = normalizeStringPart(delta.content);
    if (contentText) acc.contentParts.push(contentText);

    const reasoningFromParts = extractReasoningFromContentParts(delta.content);
    if (reasoningFromParts) acc.reasoningParts.push(reasoningFromParts);
    if (typeof delta.reasoning_content === 'string') acc.reasoningParts.push(delta.reasoning_content);
    if (typeof delta.reasoning === 'string') acc.reasoningParts.push(delta.reasoning);
    if (typeof delta.thinking === 'string') acc.reasoningParts.push(delta.thinking);
    if (typeof delta.refusal === 'string') acc.refusalParts.push(delta.refusal);
  } else if (first.message) {
    const contentText = normalizeStringPart(first.message.content);
    if (contentText) acc.contentParts.push(contentText);
  }

  return false;
}

export function finalizeSseAccumulator(
  acc: SseAccumulator,
  options?: { allowReasoningFallback?: boolean },
): ExtractedChatCompletion {
  const rawContent = acc.contentParts.join('');
  const { cleaned, inlineReasoning } = stripThinkTags(rawContent);
  const combinedReasoning = [acc.reasoningParts.join('').trim(), inlineReasoning ?? '']
    .filter((s) => s.length > 0)
    .join('\n')
    .trim();
  const reasoning = combinedReasoning.length > 0 ? combinedReasoning : null;
  const refusalRaw = acc.refusalParts.join('').trim();
  const refusal = refusalRaw.length > 0 ? refusalRaw : null;

  if (cleaned.length > 0) {
    return {
      text: cleaned,
      reasoning,
      refusal,
      finishReason: acc.finishReason,
      promptTokens: acc.promptTokens,
      completionTokens: acc.completionTokens,
      usedReasoningFallback: false,
    };
  }

  if (options?.allowReasoningFallback && reasoning) {
    return {
      text: reasoning,
      reasoning,
      refusal,
      finishReason: acc.finishReason,
      promptTokens: acc.promptTokens,
      completionTokens: acc.completionTokens,
      usedReasoningFallback: true,
    };
  }

  return {
    text: '',
    reasoning,
    refusal,
    finishReason: acc.finishReason,
    promptTokens: acc.promptTokens,
    completionTokens: acc.completionTokens,
    usedReasoningFallback: false,
  };
}

export function formatAiFetchError(err: unknown, timeoutSeconds: number): string {
  if (err instanceof Error) {
    if (err.name === 'TimeoutError' || /aborted due to timeout/i.test(err.message)) {
      return `Permintaan ke provider AI melebihi batas waktu (${timeoutSeconds} detik). Model reasoning Vision mungkin sedang sibuk atau lambat — coba ulangi atau pilih model Vision yang lebih cepat (misal gemini-2.5-flash / gpt-4o-mini).`;
    }
    if (err.name === 'AbortError') {
      return 'Proses AI dibatalkan.';
    }
    return err.message;
  }
  return 'Gagal menghubungi provider AI.';
}
