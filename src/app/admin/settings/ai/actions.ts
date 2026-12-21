'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { aiProviderConfigs } from '@/db/schema';
import { encryptSecret, maskApiKey } from '@/lib/crypto';
import { getAdminContextOrNull, writeAuditLog } from '@/lib/dal/rbac';
import { decryptSecret } from '@/lib/crypto';
import { validateAiBaseUrl } from '@/lib/security/ssrf';
import { callOpenAiCompatible, getActiveAiConfig } from '@/lib/services/ai-provider';

const ASCII_KEY_REGEX = /^[\x21-\x7E]+$/;

const aiProfileSchema = z.object({
  id: z.string().trim().min(1).max(120).optional(),
  name: z.string().trim().min(2).max(100),
  preset: z.string().trim().min(2).max(40).default('custom'),
  baseUrl: z.string().trim().min(10).max(260),
  modelName: z.string().trim().min(2).max(160),
  fallbackModelName: z.string().trim().max(160).optional().nullable(),
  visionModelName: z.string().trim().max(160).optional().nullable(),
  apiKey: z
    .string()
    .trim()
    .max(400)
    .refine((val) => val.length === 0 || ASCII_KEY_REGEX.test(val), {
      message:
        'API Key mengandung karakter non-ASCII (misal tanda "…" hasil salin terpotong atau spasi). Salin ulang API Key utuh dari dashboard provider.',
    })
    .optional(),
  maxTokensPerReq: z.number().int().min(256).max(32_000).default(2000),
  dailyQuotaPerUser: z.number().int().min(1).max(1000).default(25),
  temperaturePct: z.number().int().min(0).max(100).default(20),
  timeoutMs: z.number().int().min(5000).max(120_000).default(35_000),
  inputPriceCentsPer1m: z.number().int().min(0).max(100_000).default(0),
  outputPriceCentsPer1m: z.number().int().min(0).max(100_000).default(0),
  cachedModels: z.array(z.string().max(160)).max(500).optional(),
  enableTranslate: z.boolean().default(true),
  enableDiacritize: z.boolean().default(true),
  enableOcr: z.boolean().default(true),
  makeActive: z.boolean().default(true),
});

export interface AiActionResult {
  ok: boolean;
  message: string;
  id?: string;
  latencyMs?: number;
}

async function assertSuperAdminWithMfa(): Promise<{ userId: string } | AiActionResult> {
  const ctx = await getAdminContextOrNull();
  if (!ctx) {
    return { ok: false, message: 'Sesi tidak valid. Silakan login terlebih dahulu.' };
  }
  if (ctx.roleLevel < 100 && ctx.role !== 'super_admin') {
    return { ok: false, message: 'Hanya Super Admin (Level 100) yang boleh mengubah pengaturan AI.' };
  }
  if (!ctx.twoFactorEnabled) {
    return {
      ok: false,
      message: 'MFA/2FA wajib aktif pada akun Super Admin untuk mengubah konfigurasi AI.',
    };
  }
  return { userId: ctx.userId };
}

export async function saveAiProviderProfileAction(raw: unknown): Promise<AiActionResult> {
  const auth = await assertSuperAdminWithMfa();
  if ('ok' in auth) return auth;

  try {
    const parsed = aiProfileSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Konfigurasi AI tidak valid.' };
    }

    const d = parsed.data;
    const ssrfCheck = validateAiBaseUrl(d.baseUrl);
    if (!ssrfCheck.safe || !ssrfCheck.normalizedUrl) {
      return { ok: false, message: ssrfCheck.reason ?? 'Base URL ditolak proteksi SSRF.' };
    }

    const targetId = d.id || `ai-${randomUUID()}`;
    const [existing] = await db
      .select({
        id: aiProviderConfigs.id,
        apiKeyEncrypted: aiProviderConfigs.apiKeyEncrypted,
        apiKeyIv: aiProviderConfigs.apiKeyIv,
        apiKeyAuthTag: aiProviderConfigs.apiKeyAuthTag,
        apiKeyMasked: aiProviderConfigs.apiKeyMasked,
        cachedModels: aiProviderConfigs.cachedModels,
      })
      .from(aiProviderConfigs)
      .where(eq(aiProviderConfigs.id, targetId))
      .limit(1);

    let keyCols: {
      apiKeyEncrypted: string;
      apiKeyIv: string;
      apiKeyAuthTag: string;
      apiKeyMasked: string;
    };

    if (d.apiKey && d.apiKey.length >= 8) {
      const enc = encryptSecret(d.apiKey);
      keyCols = {
        apiKeyEncrypted: enc.ciphertext,
        apiKeyIv: enc.iv,
        apiKeyAuthTag: enc.authTag,
        apiKeyMasked: maskApiKey(d.apiKey),
      };
    } else if (existing) {
      keyCols = {
        apiKeyEncrypted: existing.apiKeyEncrypted,
        apiKeyIv: existing.apiKeyIv,
        apiKeyAuthTag: existing.apiKeyAuthTag,
        apiKeyMasked: existing.apiKeyMasked,
      };
    } else {
      return { ok: false, message: 'API Key wajib diisi saat membuat profil AI baru.' };
    }

    if (d.makeActive) {
      await db.update(aiProviderConfigs).set({ isActive: false });
    }

    const fallbackModel = d.fallbackModelName?.trim() || null;
    const visionModel = d.visionModelName?.trim() || null;
    const nextModels =
      d.cachedModels && d.cachedModels.length > 0
        ? d.cachedModels
        : (existing?.cachedModels ?? []);

    await db
      .insert(aiProviderConfigs)
      .values({
        id: targetId,
        name: d.name,
        preset: d.preset,
        baseUrl: ssrfCheck.normalizedUrl,
        modelName: d.modelName,
        fallbackModelName: fallbackModel,
        visionModelName: visionModel,
        ...keyCols,
        maxTokensPerReq: d.maxTokensPerReq,
        dailyQuotaPerUser: d.dailyQuotaPerUser,
        temperaturePct: d.temperaturePct,
        timeoutMs: d.timeoutMs,
        inputPriceCentsPer1m: d.inputPriceCentsPer1m,
        outputPriceCentsPer1m: d.outputPriceCentsPer1m,
        cachedModels: nextModels,
        modelsSyncedAt: d.cachedModels && d.cachedModels.length > 0 ? new Date() : null,
        enableTranslate: d.enableTranslate,
        enableDiacritize: d.enableDiacritize,
        enableOcr: d.enableOcr,
        isActive: d.makeActive,
        updatedBy: auth.userId,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: aiProviderConfigs.id,
        set: {
          name: d.name,
          preset: d.preset,
          baseUrl: ssrfCheck.normalizedUrl,
          modelName: d.modelName,
          fallbackModelName: fallbackModel,
          visionModelName: visionModel,
          ...keyCols,
          maxTokensPerReq: d.maxTokensPerReq,
          dailyQuotaPerUser: d.dailyQuotaPerUser,
          temperaturePct: d.temperaturePct,
          timeoutMs: d.timeoutMs,
          inputPriceCentsPer1m: d.inputPriceCentsPer1m,
          outputPriceCentsPer1m: d.outputPriceCentsPer1m,
          cachedModels: nextModels,
          enableTranslate: d.enableTranslate,
          enableDiacritize: d.enableDiacritize,
          enableOcr: d.enableOcr,
          isActive: d.makeActive,
          updatedBy: auth.userId,
          updatedAt: new Date(),
        },
      });

    await writeAuditLog({
      actorId: auth.userId,
      action: 'settings.ai_provider_updated',
      targetType: 'ai_provider_configs',
      targetId,
      metadata: `preset=${d.preset}, baseUrl=${ssrfCheck.normalizedUrl}, model=${d.modelName}, vision=${visionModel ?? 'same'}, active=${d.makeActive}, key=${keyCols.apiKeyMasked}`,
    });

    revalidatePath('/admin/settings/ai');
    revalidatePath('/admin/digitize');
    return {
      ok: true,
      id: targetId,
      message: d.makeActive
        ? `Profil "${d.name}" tersimpan & diaktifkan (API Key terenkripsi AES-256-GCM).`
        : `Profil "${d.name}" tersimpan sebagai cadangan.`,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal menyimpan profil AI.',
    };
  }
}

export async function activateAiProviderProfileAction(id: string): Promise<AiActionResult> {
  const auth = await assertSuperAdminWithMfa();
  if ('ok' in auth) return auth;

  try {
    const [target] = await db
      .select({ id: aiProviderConfigs.id, name: aiProviderConfigs.name })
      .from(aiProviderConfigs)
      .where(eq(aiProviderConfigs.id, id))
      .limit(1);

    if (!target) return { ok: false, message: 'Profil AI tidak ditemukan.' };

    await db.update(aiProviderConfigs).set({ isActive: false });
    await db
      .update(aiProviderConfigs)
      .set({ isActive: true, updatedBy: auth.userId, updatedAt: new Date() })
      .where(eq(aiProviderConfigs.id, id));

    await writeAuditLog({
      actorId: auth.userId,
      action: 'settings.ai_provider_activated',
      targetType: 'ai_provider_configs',
      targetId: id,
      metadata: `Activated profile ${target.name}`,
    });

    revalidatePath('/admin/settings/ai');
    revalidatePath('/admin/digitize');
    return { ok: true, message: `Profil "${target.name}" sekarang aktif.` };
  } catch (err: unknown) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal mengaktifkan profil AI.',
    };
  }
}

export async function deleteAiProviderProfileAction(id: string): Promise<AiActionResult> {
  const auth = await assertSuperAdminWithMfa();
  if ('ok' in auth) return auth;

  try {
    const [target] = await db
      .select({ id: aiProviderConfigs.id, name: aiProviderConfigs.name, isActive: aiProviderConfigs.isActive })
      .from(aiProviderConfigs)
      .where(eq(aiProviderConfigs.id, id))
      .limit(1);

    if (!target) return { ok: false, message: 'Profil AI tidak ditemukan.' };

    await db.delete(aiProviderConfigs).where(eq(aiProviderConfigs.id, id));

    await writeAuditLog({
      actorId: auth.userId,
      action: 'settings.ai_provider_deleted',
      targetType: 'ai_provider_configs',
      targetId: id,
      metadata: `Deleted profile ${target.name} (wasActive=${target.isActive})`,
    });

    revalidatePath('/admin/settings/ai');
    return { ok: true, message: `Profil "${target.name}" berhasil dihapus.` };
  } catch (err: unknown) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal menghapus profil AI.',
    };
  }
}

export async function testAiProfileConnectionAction(profileId?: string): Promise<AiActionResult> {
  const auth = await assertSuperAdminWithMfa();
  if ('ok' in auth) return auth;

  try {
    let config = await getActiveAiConfig();

    if (profileId) {
      const [row] = await db
        .select()
        .from(aiProviderConfigs)
        .where(eq(aiProviderConfigs.id, profileId))
        .limit(1);
      if (row) {
        config = {
          id: row.id,
          name: row.name,
          baseUrl: row.baseUrl,
          modelName: row.modelName,
          visionModelName: row.visionModelName,
          apiKey: decryptSecret({
            ciphertext: row.apiKeyEncrypted,
            iv: row.apiKeyIv,
            authTag: row.apiKeyAuthTag,
          }),
          maxTokensPerReq: row.maxTokensPerReq,
          dailyQuotaPerUser: row.dailyQuotaPerUser,
          temperaturePct: row.temperaturePct,
          timeoutMs: row.timeoutMs,
        };
      }
    }

    if (!config) {
      return { ok: false, message: 'Belum ada profil AI tersimpan.' };
    }

    const start = Date.now();
    // Reasoning models (e.g. MiniMax M3, DeepSeek R1, Gemini Thinking) spend tokens
    // in reasoning_content before writing message.content, so give >= 512 tokens.
    const res = await callOpenAiCompatible(
      config,
      [{ role: 'user', content: 'Jawab satu kata saja tanpa penjelasan: OK' }],
      { maxTokens: 512, allowReasoningFallback: true },
    );
    const latencyMs = Date.now() - start;

    const preview = res.text.replace(/\s+/g, ' ').slice(0, 60);
    const suffix = res.usedReasoningFallback
      ? ' (model reasoning aktif — pastikan Maks Token/Req >= 2048 untuk tugas penuh)'
      : '';

    return {
      ok: true,
      latencyMs,
      message: `Koneksi OK ke ${config.modelName} (${latencyMs} ms) · Balasan: "${preview}"${suffix}`,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal menghubungi endpoint AI.',
    };
  }
}

export async function saveAiProviderConfigAction(raw: unknown): Promise<AiActionResult> {
  return saveAiProviderProfileAction(raw);
}

export async function testAiConnectionAction(): Promise<AiActionResult> {
  return testAiProfileConnectionAction();
}
