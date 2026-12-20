import 'server-only';
import { randomUUID } from 'node:crypto';
import { and, eq, gte, sql } from 'drizzle-orm';
import { db } from '@/db';
import { aiProviderConfigs, aiUsageLogs } from '@/db/schema';
import { hasSameConsonants } from '@/lib/arabic';
import { decryptSecret } from '@/lib/crypto';
import { assertSafeResolvedHost } from '@/lib/security/ssrf';

export interface MaskedAiConfig {
  id: string;
  name: string;
  baseUrl: string;
  modelName: string;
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
  apiKey: string;
  maxTokensPerReq: number;
  dailyQuotaPerUser: number;
}

interface ChatCompletionResponse {
  choices?: { message?: { content?: string } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

export async function getMaskedAiConfig(): Promise<MaskedAiConfig | null> {
  try {
    const [row] = await db
      .select({
        id: aiProviderConfigs.id,
        name: aiProviderConfigs.name,
        baseUrl: aiProviderConfigs.baseUrl,
        modelName: aiProviderConfigs.modelName,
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
      apiKeyEncrypted: aiProviderConfigs.apiKeyEncrypted,
      apiKeyIv: aiProviderConfigs.apiKeyIv,
      apiKeyAuthTag: aiProviderConfigs.apiKeyAuthTag,
      maxTokensPerReq: aiProviderConfigs.maxTokensPerReq,
      dailyQuotaPerUser: aiProviderConfigs.dailyQuotaPerUser,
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
    apiKey,
    maxTokensPerReq: row.maxTokensPerReq,
    dailyQuotaPerUser: row.dailyQuotaPerUser,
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
  feature: 'translate' | 'diacritize';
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

export async function callOpenAiCompatible(
  config: DecryptedAiConfig,
  messages: { role: 'system' | 'user'; content: string }[],
  maxTokensOverride?: number,
): Promise<{ text: string; promptTokens: number; completionTokens: number }> {
  const safeBaseUrl = await assertSafeResolvedHost(config.baseUrl);
  const endpoint = `${safeBaseUrl}/chat/completions`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.modelName,
      temperature: 0.2,
      max_tokens: maxTokensOverride ?? config.maxTokensPerReq,
      messages,
    }),
    signal: AbortSignal.timeout(35_000),
  });

  if (!res.ok) {
    throw new Error(`Provider AI menolak permintaan (HTTP ${res.status}).`);
  }

  const json = (await res.json()) as ChatCompletionResponse;
  const text = json.choices?.[0]?.message?.content?.trim();
  if (!text) {
    throw new Error('Provider AI tidak mengembalikan teks hasil.');
  }

  return {
    text,
    promptTokens: json.usage?.prompt_tokens ?? 0,
    completionTokens: json.usage?.completion_tokens ?? 0,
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
