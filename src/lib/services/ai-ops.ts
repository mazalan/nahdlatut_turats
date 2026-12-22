import 'server-only';
import { desc, eq, gte, sql } from 'drizzle-orm';
import { db } from '@/db';
import { aiProviderConfigs, aiUsageLogs, users } from '@/db/schema';
import { decryptSecret } from '@/lib/crypto';
import { isLikelyVisionModel } from '@/lib/ai/presets';
import { assertSafeResolvedHost } from '@/lib/security/ssrf';

export interface AiProfileSummary {
  id: string;
  name: string;
  preset: string;
  baseUrl: string;
  modelName: string;
  fallbackModelName: string | null;
  visionModelName: string | null;
  apiKeyMasked: string;
  maxTokensPerReq: number;
  dailyQuotaPerUser: number;
  temperaturePct: number;
  timeoutMs: number;
  inputPriceCentsPer1m: number;
  outputPriceCentsPer1m: number;
  cachedModels: string[];
  modelsSyncedAt: string | null;
  enableTranslate: boolean;
  enableDiacritize: boolean;
  enableOcr: boolean;
  isActive: boolean;
  updatedAt: string;
}

export interface AiDailyPoint {
  date: string;
  translate: number;
  diacritize: number;
  ocr: number;
  tokens: number;
}

export interface AiBreakdownSlice {
  label: string;
  requests: number;
  tokens: number;
}

export interface AiTopUserRow {
  userId: string;
  userName: string;
  requests: number;
  tokens: number;
  costMicroUsd: number;
}

export interface AiUsageLogItem {
  id: string;
  userName: string;
  feature: 'translate' | 'diacritize' | 'ocr';
  modelUsed: string;
  bookId: string | null;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  latencyMs: number;
  status: string;
  errorCode: string | null;
  estimatedCostMicroUsd: number;
  createdAt: string;
}

export interface AiAnalyticsBundle {
  days: number;
  totals: {
    requests: number;
    tokens: number;
    costMicroUsd: number;
    avgLatencyMs: number;
    successRatePct: number;
  };
  daily: AiDailyPoint[];
  byFeature: AiBreakdownSlice[];
  byModel: AiBreakdownSlice[];
  topUsers: AiTopUserRow[];
  recentLogs: AiUsageLogItem[];
}

export async function listAiProfiles(): Promise<AiProfileSummary[]> {
  try {
    const rows = await db
      .select({
        id: aiProviderConfigs.id,
        name: aiProviderConfigs.name,
        preset: aiProviderConfigs.preset,
        baseUrl: aiProviderConfigs.baseUrl,
        modelName: aiProviderConfigs.modelName,
        fallbackModelName: aiProviderConfigs.fallbackModelName,
        visionModelName: aiProviderConfigs.visionModelName,
        apiKeyMasked: aiProviderConfigs.apiKeyMasked,
        maxTokensPerReq: aiProviderConfigs.maxTokensPerReq,
        dailyQuotaPerUser: aiProviderConfigs.dailyQuotaPerUser,
        temperaturePct: aiProviderConfigs.temperaturePct,
        timeoutMs: aiProviderConfigs.timeoutMs,
        inputPriceCentsPer1m: aiProviderConfigs.inputPriceCentsPer1m,
        outputPriceCentsPer1m: aiProviderConfigs.outputPriceCentsPer1m,
        cachedModels: aiProviderConfigs.cachedModels,
        modelsSyncedAt: aiProviderConfigs.modelsSyncedAt,
        enableTranslate: aiProviderConfigs.enableTranslate,
        enableDiacritize: aiProviderConfigs.enableDiacritize,
        enableOcr: aiProviderConfigs.enableOcr,
        isActive: aiProviderConfigs.isActive,
        updatedAt: aiProviderConfigs.updatedAt,
      })
      .from(aiProviderConfigs)
      .orderBy(desc(aiProviderConfigs.isActive), desc(aiProviderConfigs.updatedAt));

    return rows.map((r) => ({
      ...r,
      cachedModels: Array.isArray(r.cachedModels) ? r.cachedModels : [],
      modelsSyncedAt: r.modelsSyncedAt ? r.modelsSyncedAt.toISOString() : null,
      updatedAt: r.updatedAt.toISOString(),
    }));
  } catch {
    return [];
  }
}

interface ModelsListResponse {
  data?: { id?: string }[];
}

export async function detectProviderModels(input: {
  profileId?: string;
  baseUrl: string;
  apiKey?: string;
}): Promise<{
  models: string[];
  visionModels: string[];
  syncedAt: string;
}> {
  const safeBaseUrl = await assertSafeResolvedHost(input.baseUrl);
  let resolvedKey = input.apiKey?.trim() ?? '';

  if (!resolvedKey && input.profileId) {
    const [existing] = await db
      .select({
        apiKeyEncrypted: aiProviderConfigs.apiKeyEncrypted,
        apiKeyIv: aiProviderConfigs.apiKeyIv,
        apiKeyAuthTag: aiProviderConfigs.apiKeyAuthTag,
      })
      .from(aiProviderConfigs)
      .where(eq(aiProviderConfigs.id, input.profileId))
      .limit(1);

    if (existing) {
      resolvedKey = decryptSecret({
        ciphertext: existing.apiKeyEncrypted,
        iv: existing.apiKeyIv,
        authTag: existing.apiKeyAuthTag,
      });
    }
  }

  if (!resolvedKey) {
    throw new Error('Isi API Key atau pilih profil tersimpan terlebih dahulu.');
  }
  if (!/^[\x21-\x7E]+$/.test(resolvedKey)) {
    throw new Error(
      'API Key mengandung karakter tidak valid (seperti tanda "…" hasil salin terpotong atau spasi). Salin ulang API Key utuh dari provider.',
    );
  }

  const endpoint = `${safeBaseUrl}/models`;
  const res = await fetch(endpoint, {
    method: 'GET',
    // Never follow redirects: a 3xx could point at an internal host after the SSRF check.
    redirect: 'manual',
    headers: {
      Authorization: `Bearer ${resolvedKey}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(12_000),
  });

  if (!res.ok) {
    throw new Error(`Endpoint /models menolak permintaan (HTTP ${res.status}).`);
  }

  const json = (await res.json()) as ModelsListResponse;
  const uniqueIds = Array.from(
    new Set(
      (json.data ?? [])
        .map((m) => (typeof m.id === 'string' ? m.id.trim() : ''))
        .filter((id) => id.length > 0 && id.length <= 160),
    ),
  ).sort((a, b) => a.localeCompare(b));

  if (uniqueIds.length === 0) {
    throw new Error('Endpoint merespons sukses tetapi tidak mengembalikan daftar model.');
  }

  const now = new Date();
  if (input.profileId) {
    await db
      .update(aiProviderConfigs)
      .set({
        cachedModels: uniqueIds.slice(0, 500),
        modelsSyncedAt: now,
      })
      .where(eq(aiProviderConfigs.id, input.profileId));
  }

  return {
    models: uniqueIds.slice(0, 500),
    visionModels: uniqueIds.filter(isLikelyVisionModel).slice(0, 200),
    syncedAt: now.toISOString(),
  };
}

export async function getAiAnalyticsAndLogs(daysInput = 30): Promise<AiAnalyticsBundle> {
  const days = Math.max(7, Math.min(90, Math.floor(daysInput)));
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - days);
  since.setUTCHours(0, 0, 0, 0);

  const empty: AiAnalyticsBundle = {
    days,
    totals: {
      requests: 0,
      tokens: 0,
      costMicroUsd: 0,
      avgLatencyMs: 0,
      successRatePct: 100,
    },
    daily: [],
    byFeature: [],
    byModel: [],
    topUsers: [],
    recentLogs: [],
  };

  try {
    const [totalsRows, dailyRows, featureRows, modelRows, topUserRows, logRows] = await Promise.all([
      db
        .select({
          requests: sql<number>`count(*)::int`,
          tokens: sql<number>`coalesce(sum(${aiUsageLogs.promptTokens} + ${aiUsageLogs.completionTokens}), 0)::int`,
          costMicroUsd: sql<number>`coalesce(sum(${aiUsageLogs.estimatedCostMicroUsd}), 0)::int`,
          avgLatencyMs: sql<number>`coalesce(round(avg(nullif(${aiUsageLogs.latencyMs}, 0))), 0)::int`,
          okCount: sql<number>`count(*) filter (where ${aiUsageLogs.status} = 'ok')::int`,
        })
        .from(aiUsageLogs)
        .where(gte(aiUsageLogs.createdAt, since)),

      db
        .select({
          day: sql<string>`to_char(date_trunc('day', ${aiUsageLogs.createdAt}), 'YYYY-MM-DD')`,
          translate: sql<number>`count(*) filter (where ${aiUsageLogs.feature} = 'translate')::int`,
          diacritize: sql<number>`count(*) filter (where ${aiUsageLogs.feature} = 'diacritize')::int`,
          ocr: sql<number>`count(*) filter (where ${aiUsageLogs.feature} = 'ocr')::int`,
          tokens: sql<number>`coalesce(sum(${aiUsageLogs.promptTokens} + ${aiUsageLogs.completionTokens}), 0)::int`,
        })
        .from(aiUsageLogs)
        .where(gte(aiUsageLogs.createdAt, since))
        .groupBy(sql`date_trunc('day', ${aiUsageLogs.createdAt})`)
        .orderBy(sql`date_trunc('day', ${aiUsageLogs.createdAt})`),

      db
        .select({
          feature: aiUsageLogs.feature,
          requests: sql<number>`count(*)::int`,
          tokens: sql<number>`coalesce(sum(${aiUsageLogs.promptTokens} + ${aiUsageLogs.completionTokens}), 0)::int`,
        })
        .from(aiUsageLogs)
        .where(gte(aiUsageLogs.createdAt, since))
        .groupBy(aiUsageLogs.feature),

      db
        .select({
          modelUsed: aiUsageLogs.modelUsed,
          requests: sql<number>`count(*)::int`,
          tokens: sql<number>`coalesce(sum(${aiUsageLogs.promptTokens} + ${aiUsageLogs.completionTokens}), 0)::int`,
        })
        .from(aiUsageLogs)
        .where(gte(aiUsageLogs.createdAt, since))
        .groupBy(aiUsageLogs.modelUsed)
        .orderBy(sql`count(*) desc`)
        .limit(8),

      db
        .select({
          userId: aiUsageLogs.userId,
          userName: sql<string>`coalesce(${users.name}, 'Pengguna')`,
          requests: sql<number>`count(*)::int`,
          tokens: sql<number>`coalesce(sum(${aiUsageLogs.promptTokens} + ${aiUsageLogs.completionTokens}), 0)::int`,
          costMicroUsd: sql<number>`coalesce(sum(${aiUsageLogs.estimatedCostMicroUsd}), 0)::int`,
        })
        .from(aiUsageLogs)
        .leftJoin(users, eq(aiUsageLogs.userId, users.id))
        .where(gte(aiUsageLogs.createdAt, since))
        .groupBy(aiUsageLogs.userId, users.name)
        .orderBy(sql`count(*) desc`)
        .limit(8),

      db
        .select({
          id: aiUsageLogs.id,
          userName: sql<string>`coalesce(${users.name}, 'Pengguna')`,
          feature: aiUsageLogs.feature,
          modelUsed: aiUsageLogs.modelUsed,
          bookId: aiUsageLogs.bookId,
          promptTokens: aiUsageLogs.promptTokens,
          completionTokens: aiUsageLogs.completionTokens,
          latencyMs: aiUsageLogs.latencyMs,
          status: aiUsageLogs.status,
          errorCode: aiUsageLogs.errorCode,
          estimatedCostMicroUsd: aiUsageLogs.estimatedCostMicroUsd,
          createdAt: aiUsageLogs.createdAt,
        })
        .from(aiUsageLogs)
        .leftJoin(users, eq(aiUsageLogs.userId, users.id))
        .orderBy(desc(aiUsageLogs.createdAt))
        .limit(150),
    ]);

    const t = totalsRows[0];
    const reqCount = t?.requests ?? 0;
    const okCount = t?.okCount ?? 0;

    return {
      days,
      totals: {
        requests: reqCount,
        tokens: t?.tokens ?? 0,
        costMicroUsd: t?.costMicroUsd ?? 0,
        avgLatencyMs: t?.avgLatencyMs ?? 0,
        successRatePct: reqCount > 0 ? Math.round((okCount / reqCount) * 1000) / 10 : 100,
      },
      daily: dailyRows.map((d) => ({
        date: d.day,
        translate: d.translate,
        diacritize: d.diacritize,
        ocr: d.ocr,
        tokens: d.tokens,
      })),
      byFeature: featureRows.map((f) => ({
        label: f.feature,
        requests: f.requests,
        tokens: f.tokens,
      })),
      byModel: modelRows.map((m) => ({
        label: m.modelUsed,
        requests: m.requests,
        tokens: m.tokens,
      })),
      topUsers: topUserRows,
      recentLogs: logRows.map((l) => ({
        id: l.id,
        userName: l.userName,
        feature: l.feature,
        modelUsed: l.modelUsed,
        bookId: l.bookId,
        promptTokens: l.promptTokens,
        completionTokens: l.completionTokens,
        totalTokens: l.promptTokens + l.completionTokens,
        latencyMs: l.latencyMs,
        status: l.status,
        errorCode: l.errorCode,
        estimatedCostMicroUsd: l.estimatedCostMicroUsd,
        createdAt: l.createdAt.toISOString(),
      })),
    };
  } catch {
    return empty;
  }
}
