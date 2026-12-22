import 'server-only';
import { randomUUID } from 'node:crypto';
import { and, eq, gte, sql } from 'drizzle-orm';
import { db } from '@/db';
import { aiProviderConfigs, aiUsageLogs } from '@/db/schema';
import {
  AI_TOKEN_FLOORS,
  buildEmptyAiResponseError,
  computeEscalatedTokenBudget,
  computeSafeTokenBudget,
  createSseAccumulator,
  extractChatCompletionText,
  feedSseDataLine,
  finalizeSseAccumulator,
  formatAiFetchError,
  type ExtractedChatCompletion,
} from '@/lib/ai/response-parser';
import { hasSameConsonants } from '@/lib/arabic';
import { decryptSecret } from '@/lib/crypto';
import { assertSafeResolvedHost } from '@/lib/security/ssrf';
import {
  parseVisionOcrJson,
  type ParsedVisionOcrOutput,
} from '@/lib/validators/digitization';

export interface MaskedAiConfig {
  id: string;
  name: string;
  baseUrl: string;
  modelName: string;
  visionModelName: string | null;
  apiKeyMasked: string;
  maxTokensPerReq: number;
  dailyQuotaPerUser: number;
  isActive: boolean;
  updatedAt: string;
}

export interface DecryptedAiConfig {
  id: string;
  name: string;
  baseUrl: string;
  modelName: string;
  visionModelName: string | null;
  apiKey: string;
  maxTokensPerReq: number;
  dailyQuotaPerUser: number;
  temperaturePct?: number;
  timeoutMs?: number;
}

export async function getMaskedAiConfig(): Promise<MaskedAiConfig | null> {
  try {
    const [row] = await db
      .select({
        id: aiProviderConfigs.id,
        name: aiProviderConfigs.name,
        baseUrl: aiProviderConfigs.baseUrl,
        modelName: aiProviderConfigs.modelName,
        visionModelName: aiProviderConfigs.visionModelName,
        apiKeyMasked: aiProviderConfigs.apiKeyMasked,
        maxTokensPerReq: aiProviderConfigs.maxTokensPerReq,
        dailyQuotaPerUser: aiProviderConfigs.dailyQuotaPerUser,
        isActive: aiProviderConfigs.isActive,
        updatedAt: aiProviderConfigs.updatedAt,
      })
      .from(aiProviderConfigs)
      .where(eq(aiProviderConfigs.isActive, true))
      .limit(1);

    if (!row) return null;
    return { ...row, updatedAt: row.updatedAt.toISOString() };
  } catch {
    return null;
  }
}

export async function getActiveAiConfig(): Promise<DecryptedAiConfig | null> {
  const [row] = await db
    .select({
      id: aiProviderConfigs.id,
      name: aiProviderConfigs.name,
      baseUrl: aiProviderConfigs.baseUrl,
      modelName: aiProviderConfigs.modelName,
      visionModelName: aiProviderConfigs.visionModelName,
      apiKeyEncrypted: aiProviderConfigs.apiKeyEncrypted,
      apiKeyIv: aiProviderConfigs.apiKeyIv,
      apiKeyAuthTag: aiProviderConfigs.apiKeyAuthTag,
      maxTokensPerReq: aiProviderConfigs.maxTokensPerReq,
      dailyQuotaPerUser: aiProviderConfigs.dailyQuotaPerUser,
      temperaturePct: aiProviderConfigs.temperaturePct,
      timeoutMs: aiProviderConfigs.timeoutMs,
    })
    .from(aiProviderConfigs)
    .where(eq(aiProviderConfigs.isActive, true))
    .limit(1);

  if (!row) return null;

  const apiKey = decryptSecret({
    ciphertext: row.apiKeyEncrypted,
    iv: row.apiKeyIv,
    authTag: row.apiKeyAuthTag,
  });

  return {
    id: row.id,
    name: row.name,
    baseUrl: row.baseUrl,
    modelName: row.modelName,
    visionModelName: row.visionModelName,
    apiKey,
    maxTokensPerReq: row.maxTokensPerReq,
    dailyQuotaPerUser: row.dailyQuotaPerUser,
    temperaturePct: row.temperaturePct,
    timeoutMs: row.timeoutMs,
  };
}

export async function checkDailyQuota(userId: string, limit: number): Promise<boolean> {
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const [row] = await db
    .select({ used: sql<number>`count(*)::int` })
    .from(aiUsageLogs)
    .where(and(eq(aiUsageLogs.userId, userId), gte(aiUsageLogs.createdAt, startOfDay)));

  return (row?.used ?? 0) < limit;
}

export async function recordAiUsage(input: {
  userId: string;
  feature: 'translate' | 'diacritize' | 'ocr';
  bookId?: string | null;
  pageId?: string | null;
  modelUsed: string;
  promptTokens: number;
  completionTokens: number;
}): Promise<void> {
  await db.insert(aiUsageLogs).values({
    id: `aiu-${randomUUID()}`,
    userId: input.userId,
    feature: input.feature,
    bookId: input.bookId ?? null,
    pageId: input.pageId ?? null,
    modelUsed: input.modelUsed,
    promptTokens: input.promptTokens,
    completionTokens: input.completionTokens,
  });
}

async function readProviderErrorDetail(res: Response): Promise<string> {
  try {
    const errBody = (await res.json()) as { error?: { message?: unknown } };
    if (typeof errBody?.error?.message === 'string' && errBody.error.message.trim()) {
      return ` — ${errBody.error.message.trim().slice(0, 180)}`;
    }
  } catch {
    // ignore non-JSON error body
  }
  return '';
}

async function consumeChatCompletionResponse(
  res: Response,
  options: {
    allowReasoningFallback?: boolean;
    idleTimeoutMs: number;
    controller: AbortController;
  },
): Promise<ExtractedChatCompletion> {
  const contentType = res.headers.get('content-type')?.toLowerCase() ?? '';
  if (!contentType.includes('text/event-stream') || !res.body) {
    const json: unknown = await res.json();
    return extractChatCompletionText(json, {
      allowReasoningFallback: options.allowReasoningFallback,
    });
  }

  const acc = createSseAccumulator();
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let idleTimer: ReturnType<typeof setTimeout> | null = null;

  const resetIdleTimer = (): void => {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      options.controller.abort(new DOMException('Stream idle timeout', 'TimeoutError'));
    }, options.idleTimeoutMs);
  };

  resetIdleTimer();
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      resetIdleTimer();
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const isDone = feedSseDataLine(acc, line);
        if (isDone) break;
      }
    }
    if (buffer.trim()) {
      feedSseDataLine(acc, buffer);
    }
  } finally {
    if (idleTimer) clearTimeout(idleTimer);
    reader.releaseLock();
  }

  return finalizeSseAccumulator(acc, {
    allowReasoningFallback: options.allowReasoningFallback,
  });
}

function createLinkedAbortController(
  totalTimeoutMs: number,
  externalSignal?: AbortSignal,
): { controller: AbortController; cleanup: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new DOMException('Request timeout', 'TimeoutError'));
  }, totalTimeoutMs);

  const onExternalAbort = (): void => {
    controller.abort(externalSignal?.reason ?? new DOMException('Aborted', 'AbortError'));
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      onExternalAbort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return {
    controller,
    cleanup: () => {
      clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    },
  };
}

export interface AiCompletionOptions {
  maxTokens?: number;
  allowReasoningFallback?: boolean;
  disableAutoEscalate?: boolean;
}

export async function callOpenAiCompatible(
  config: DecryptedAiConfig,
  messages: { role: 'system' | 'user'; content: string }[],
  maxTokensOrOptions?: number | AiCompletionOptions,
): Promise<{
  text: string;
  promptTokens: number;
  completionTokens: number;
  usedReasoningFallback?: boolean;
}> {
  const safeBaseUrl = await assertSafeResolvedHost(config.baseUrl);
  const endpoint = `${safeBaseUrl}/chat/completions`;
  const opts: AiCompletionOptions =
    typeof maxTokensOrOptions === 'number'
      ? { maxTokens: maxTokensOrOptions }
      : (maxTokensOrOptions ?? {});
  const temperature =
    typeof config.temperaturePct === 'number'
      ? Math.max(0, Math.min(1, config.temperaturePct / 100))
      : 0.2;
  const timeoutMs =
    typeof config.timeoutMs === 'number' && config.timeoutMs >= 5000
      ? Math.min(config.timeoutMs, 180_000)
      : 60_000;

  const initialMaxTokens =
    opts.maxTokens ?? computeSafeTokenBudget(config.maxTokensPerReq, AI_TOKEN_FLOORS.text);

  async function runAttempt(
    attemptMessages: { role: 'system' | 'user'; content: string }[],
    maxTokens: number,
  ) {
    const res = await fetch(endpoint, {
      method: 'POST',
      // Never follow redirects: a 3xx could point at an internal host after the SSRF check.
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.modelName,
        temperature,
        max_tokens: maxTokens,
        messages: attemptMessages,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      const detail = await readProviderErrorDetail(res);
      throw new Error(`Provider AI menolak permintaan (HTTP ${res.status})${detail}.`);
    }

    const json: unknown = await res.json();
    return extractChatCompletionText(json, {
      allowReasoningFallback: opts.allowReasoningFallback,
    });
  }

  let extracted = await runAttempt(messages, initialMaxTokens);
  let totalPromptTokens = extracted.promptTokens;
  let totalCompletionTokens = extracted.completionTokens;

  // Auto-escalate once if a reasoning model spent all tokens thinking before answering
  if (
    !extracted.text &&
    extracted.finishReason === 'length' &&
    !opts.disableAutoEscalate &&
    !opts.allowReasoningFallback
  ) {
    const escalated = computeEscalatedTokenBudget(initialMaxTokens, 8192);
    if (escalated) {
      const conciseMessages: { role: 'system' | 'user'; content: string }[] = [
        {
          role: 'system',
          content:
            'Berpikir secara sangat ringkas lalu langsung tulis jawaban akhir yang diminta tanpa uraian panjang.',
        },
        ...messages,
      ];
      extracted = await runAttempt(conciseMessages, escalated);
      totalPromptTokens += extracted.promptTokens;
      totalCompletionTokens += extracted.completionTokens;
    }
  }

  if (!extracted.text) {
    throw new Error(buildEmptyAiResponseError(extracted));
  }

  return {
    text: extracted.text,
    promptTokens: totalPromptTokens,
    completionTokens: totalCompletionTokens,
    usedReasoningFallback: extracted.usedReasoningFallback,
  };
}

export async function translateArabicPage(
  config: DecryptedAiConfig,
  textAr: string,
  style: 'modern_id' | 'tahqiq_pesantren',
): Promise<{ translatedText: string; promptTokens: number; completionTokens: number }> {
  const systemPrompt =
    style === 'tahqiq_pesantren'
      ? 'Anda adalah kiai ahli kitab kuning Nusantara. Terjemahkan teks Arab turats berikut ke bahasa Indonesia dengan gaya tahqiq pesantren yang teliti, menjaga istilah fikih/nahwu klasik serta susunan makna yang mudah dikaji santri. Keluarkan hanya hasil terjemahan tanpa pengantar.'
      : 'Anda adalah penerjemah filologi Arab klasik ke bahasa Indonesia ilmiah modern yang lugas, akurat, dan setia pada teks sumber. Keluarkan hanya hasil terjemahan tanpa pengantar.';

  const result = await callOpenAiCompatible(config, [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: textAr },
  ]);

  return {
    translatedText: result.text,
    promptTokens: result.promptTokens,
    completionTokens: result.completionTokens,
  };
}

export async function diacritizeArabicText(
  config: DecryptedAiConfig,
  textAr: string,
): Promise<{ diacritizedText: string; promptTokens: number; completionTokens: number }> {
  const result = await callOpenAiCompatible(config, [
    {
      role: 'system',
      content:
        'أضف التشكيل والحركات الكاملة (الفتحة، الضمة، الكسرة، السكون، الشدة، التنوين) للنص العربي التالي وفق قواعد النحو والصرف بدقة تامة. يمنع منعاً باتاً تغيير أي حرف أو حذف أو إضافة أي كلمة أو علامة غير التشكيل. أعد النص المشكول فقط دون أي شرح.',
    },
    { role: 'user', content: textAr },
  ]);

  if (!hasSameConsonants(textAr, result.text)) {
    throw new Error(
      'Hasil harakat ditolak sistem karena terdeteksi perubahan huruf asli dari naskah sumber.',
    );
  }

  return {
    diacritizedText: result.text,
    promptTokens: result.promptTokens,
    completionTokens: result.completionTokens,
  };
}

const SCRIPT_INSTRUCTIONS: Readonly<Record<'arab' | 'pegon' | 'jawi', string>> = {
  arab: 'Teks ini adalah kitab klasik/cetakan tua berbahasa Arab (gundul atau berharakat). Transkripsikan seluruh huruf, hamzah, titik, dan harakat yang tampak secara tepat.',
  pegon:
    'Teks ini adalah aksara Arab Pegon (Jawa/Sunda/Madura berhuruf Arab seperti ڠ، چ، ڤ، گ، ڽ). Pertahankan seluruh titik & bentuk huruf Pegon apa adanya tanpa men-Arabkannya.',
  jawi: 'Teks ini adalah aksara Jawi Melayu klasik (چ، ڠ، ڤ، گ، ڽ). Pertahankan seluruh ejaan Jawi klasik tanpa mengubah kata.',
};

export async function callOpenAiCompatibleVision(
  config: DecryptedAiConfig,
  input: {
    scriptType: 'arab' | 'pegon' | 'jawi';
    imageDataUrl: string;
    signal?: AbortSignal;
  },
): Promise<{
  parsed: ParsedVisionOcrOutput;
  modelUsed: string;
  promptTokens: number;
  completionTokens: number;
}> {
  const safeBaseUrl = await assertSafeResolvedHost(config.baseUrl);
  const endpoint = `${safeBaseUrl}/chat/completions`;
  const modelUsed = config.visionModelName?.trim() || config.modelName;

  const systemPrompt = [
    'Anda adalah ahli filologi & kodikologi manuskrip Islam Nusantara.',
    SCRIPT_INSTRUCTIONS[input.scriptType],
    'Pisahkan bagian halaman secara rapi ke dalam JSON murni dengan kunci:',
    '{"headingAr": string|null, "matanAr": string|null, "syarahAr": string|null, "footnotesAr": string|null, "uncertainWords": string[]}',
    'Aturan:',
    '- headingAr: judul bab/fasal utama pada halaman (atau null jika tidak ada).',
    '- matanAr: blok matan terpisah/di dalam kurung utama atau atas garis pemisah (atau null jika bukan kitab bermatan).',
    '- syarahAr: isi teks utama halaman (wajib terisi jika halaman memiliki isi).',
    '- footnotesAr: catatan kaki/hasyiyah di bawah garis pemisah (atau null jika tidak ada).',
    '- uncertainWords: daftar kata yang buram/terpotong/kurang jelas untuk dicek pentashih.',
    'Jangan mengarang kata yang tidak ada di gambar. Berpikir sangat ringkas (tanpa penalaran panjang) lalu langsung keluarkan HANYA objek JSON valid tanpa teks tambahan.',
  ].join('\n');

  const totalTimeoutMs = Math.max(
    typeof config.timeoutMs === 'number' && config.timeoutMs >= 5000
      ? Math.min(config.timeoutMs, 180_000)
      : 150_000,
    150_000,
  );
  const initialMaxTokens = computeSafeTokenBudget(
    config.maxTokensPerReq,
    AI_TOKEN_FLOORS.visionOcr,
  );

  async function runVisionAttempt(
    maxTokens: number,
    useStream: boolean,
    extraSystemNote?: string,
  ): Promise<ExtractedChatCompletion> {
    const { controller, cleanup } = createLinkedAbortController(totalTimeoutMs, input.signal);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        // Never follow redirects: a 3xx could point at an internal host after the SSRF check.
        redirect: 'manual',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: modelUsed,
          temperature: 0.1,
          max_tokens: maxTokens,
          stream: useStream,
          messages: [
            {
              role: 'system',
              content: extraSystemNote ? `${systemPrompt}\n${extraSystemNote}` : systemPrompt,
            },
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: 'Transkripsikan halaman kitab pada gambar ini ke JSON terstruktur sesuai aturan kodikologi. Langsung keluarkan JSON.',
                },
                {
                  type: 'image_url',
                  image_url: { url: input.imageDataUrl, detail: 'auto' },
                },
              ],
            },
          ],
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        // Some gateways reject stream=true with HTTP 400; fall back to non-streaming once
        if (useStream && res.status === 400) {
          return runVisionAttempt(maxTokens, false, extraSystemNote);
        }
        const detail = await readProviderErrorDetail(res);
        throw new Error(`Endpoint Vision AI menolak permintaan (HTTP ${res.status})${detail}.`);
      }

      return await consumeChatCompletionResponse(res, {
        idleTimeoutMs: 95_000,
        controller,
      });
    } catch (err: unknown) {
      if (input.signal?.aborted) {
        throw new DOMException('OCR dibatalkan oleh pengguna.', 'AbortError');
      }
      throw new Error(formatAiFetchError(err, Math.round(totalTimeoutMs / 1000)));
    } finally {
      cleanup();
    }
  }

  let extracted = await runVisionAttempt(initialMaxTokens, true);
  let totalPromptTokens = extracted.promptTokens;
  let totalCompletionTokens = extracted.completionTokens;

  // Auto-escalate once if a reasoning vision model exhausted initialMaxTokens while thinking
  if (!extracted.text && extracted.finishReason === 'length') {
    const escalated = computeEscalatedTokenBudget(initialMaxTokens, 16_384);
    if (escalated) {
      extracted = await runVisionAttempt(
        escalated,
        true,
        'PENTING: Lewati penalaran panjang dan segera tulis objek JSON hasil OCR sekarang juga.',
      );
      totalPromptTokens += extracted.promptTokens;
      totalCompletionTokens += extracted.completionTokens;
    }
  }

  if (!extracted.text) {
    throw new Error(
      extracted.reasoning && extracted.finishReason === 'length'
        ? 'Model Vision AI tetap menghabiskan batas token untuk penalaran meski sudah dieskalasi otomatis (hingga 32.768 token). Gunakan model Vision non-reasoning (misal gemini-2.5-flash / gpt-4o / qwen-vl) untuk OCR lebih cepat & hemat.'
        : buildEmptyAiResponseError(extracted),
    );
  }

  return {
    parsed: parseVisionOcrJson(extracted.text),
    modelUsed,
    promptTokens: totalPromptTokens,
    completionTokens: totalCompletionTokens,
  };
}
