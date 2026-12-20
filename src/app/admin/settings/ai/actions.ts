'use server';

import { revalidatePath } from 'next/cache';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { aiProviderConfigs } from '@/db/schema';
import { encryptSecret, maskApiKey } from '@/lib/crypto';
import { getAdminContextOrNull, writeAuditLog } from '@/lib/dal/rbac';
import { validateAiBaseUrl } from '@/lib/security/ssrf';
import { callOpenAiCompatible, getActiveAiConfig } from '@/lib/services/ai-provider';

const aiConfigSchema = z.object({
  name: z.string().trim().min(2).max(100),
  baseUrl: z.string().trim().min(10).max(260),
  modelName: z.string().trim().min(2).max(120),
  visionModelName: z.string().trim().max(120).optional().nullable(),
  apiKey: z.string().trim().max(400).optional(),
  maxTokensPerReq: z.number().int().min(256).max(16_000).default(2000),
  dailyQuotaPerUser: z.number().int().min(1).max(500).default(25),
});

export interface AiActionResult {
  ok: boolean;
  message: string;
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
      message: 'MFA/2FA wajib aktif pada akun Super Admin untuk mengubah API Key AI.',
    };
  }
  return { userId: ctx.userId };
}

export async function saveAiProviderConfigAction(raw: unknown): Promise<AiActionResult> {
  const auth = await assertSuperAdminWithMfa();
  if ('ok' in auth) return auth;

  try {
    const parsed = aiConfigSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Konfigurasi AI tidak valid.' };
    }

    const ssrfCheck = validateAiBaseUrl(parsed.data.baseUrl);
    if (!ssrfCheck.safe || !ssrfCheck.normalizedUrl) {
      return { ok: false, message: ssrfCheck.reason ?? 'Base URL ditolak proteksi SSRF.' };
    }

    const [existing] = await db
      .select({
        id: aiProviderConfigs.id,
        apiKeyEncrypted: aiProviderConfigs.apiKeyEncrypted,
        apiKeyIv: aiProviderConfigs.apiKeyIv,
        apiKeyAuthTag: aiProviderConfigs.apiKeyAuthTag,
        apiKeyMasked: aiProviderConfigs.apiKeyMasked,
      })
      .from(aiProviderConfigs)
      .where(eq(aiProviderConfigs.id, 'default-ai-provider'))
      .limit(1);

    let keyCols: {
      apiKeyEncrypted: string;
      apiKeyIv: string;
      apiKeyAuthTag: string;
      apiKeyMasked: string;
    };

    if (parsed.data.apiKey && parsed.data.apiKey.length >= 8) {
      const enc = encryptSecret(parsed.data.apiKey);
      keyCols = {
        apiKeyEncrypted: enc.ciphertext,
        apiKeyIv: enc.iv,
        apiKeyAuthTag: enc.authTag,
        apiKeyMasked: maskApiKey(parsed.data.apiKey),
      };
    } else if (existing) {
      keyCols = {
        apiKeyEncrypted: existing.apiKeyEncrypted,
        apiKeyIv: existing.apiKeyIv,
        apiKeyAuthTag: existing.apiKeyAuthTag,
        apiKeyMasked: existing.apiKeyMasked,
      };
    } else {
      return { ok: false, message: 'API Key wajib diisi saat konfigurasi pertama.' };
    }

    const visionModel = parsed.data.visionModelName?.trim() || null;

    await db
      .insert(aiProviderConfigs)
      .values({
        id: 'default-ai-provider',
        name: parsed.data.name,
        baseUrl: ssrfCheck.normalizedUrl,
        modelName: parsed.data.modelName,
        visionModelName: visionModel,
        ...keyCols,
        maxTokensPerReq: parsed.data.maxTokensPerReq,
        dailyQuotaPerUser: parsed.data.dailyQuotaPerUser,
        isActive: true,
        updatedBy: auth.userId,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: aiProviderConfigs.id,
        set: {
          name: parsed.data.name,
          baseUrl: ssrfCheck.normalizedUrl,
          modelName: parsed.data.modelName,
          visionModelName: visionModel,
          ...keyCols,
          maxTokensPerReq: parsed.data.maxTokensPerReq,
          dailyQuotaPerUser: parsed.data.dailyQuotaPerUser,
          isActive: true,
          updatedBy: auth.userId,
          updatedAt: new Date(),
        },
      });

    await writeAuditLog({
      actorId: auth.userId,
      action: 'settings.ai_provider_updated',
      targetType: 'ai_provider_configs',
      targetId: 'default-ai-provider',
      metadata: `baseUrl=${ssrfCheck.normalizedUrl}, model=${parsed.data.modelName}, vision=${visionModel ?? 'same'}, key=${keyCols.apiKeyMasked}`,
    });

    revalidatePath('/admin/settings/ai');
    return { ok: true, message: 'Konfigurasi AI tersimpan & API Key terenkripsi AES-256-GCM.' };
  } catch (err: unknown) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi AI.',
    };
  }
}

export async function testAiConnectionAction(): Promise<AiActionResult> {
  const auth = await assertSuperAdminWithMfa();
  if ('ok' in auth) return auth;

  try {
    const config = await getActiveAiConfig();
    if (!config) {
      return { ok: false, message: 'Belum ada konfigurasi AI aktif tersimpan.' };
    }

    const res = await callOpenAiCompatible(
      config,
      [{ role: 'user', content: 'Jawab satu kata saja: OK' }],
      16,
    );

    return {
      ok: true,
      message: `Koneksi berhasil ke ${config.modelName}! Balasan: "${res.text.slice(0, 40)}"`,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal menghubungi endpoint AI.',
    };
  }
}
