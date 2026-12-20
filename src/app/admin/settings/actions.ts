'use server';

import { revalidatePath } from 'next/cache';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { siteSettings, storageConfigs } from '@/db/schema';
import { encryptSecret, maskApiKey } from '@/lib/crypto';
import { requireMenuPermission, writeAuditLog } from '@/lib/dal/rbac';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';
import {
  migrateLocalMediaAssetsToR2,
  testR2StorageConnection,
  type StorageMigrationResult,
} from '@/lib/storage/config';
import {
  appearanceSettingsSchema,
  generalSettingsSchema,
  homeSettingsSchema,
  seoSystemSettingsSchema,
  storageConfigUpdateSchema,
  wacanaSettingsSchema,
} from '@/lib/validators/settings';

export interface SettingsActionResult {
  ok: boolean;
  message: string;
}

const SECTION_SCHEMAS = {
  general: {
    schema: generalSettingsSchema,
    description: 'Identitas situs, kontak, sosial media, dan footer.',
  },
  home: {
    schema: homeSettingsSchema,
    description: 'Konfigurasi hero, visibilitas seksi, dan slider kitab beranda.',
  },
  wacana: {
    schema: wacanaSettingsSchema,
    description: 'Tata letak, jumlah per halaman, dan opsi tampilan /wacana.',
  },
  appearance: {
    schema: appearanceSettingsSchema,
    description: 'Default tema warna, preset font, dan skala ukuran tulisan.',
  },
  seo: {
    schema: seoSystemSettingsSchema,
    description: 'Canonical URL, OG image, analitik, dan mode pemeliharaan.',
  },
} as const;

export type SettingsSectionKey = keyof typeof SECTION_SCHEMAS;

function handleAuthErr(err: unknown): SettingsActionResult {
  if (err instanceof UnauthorizedError) {
    return { ok: false, message: 'Sesi tidak valid. Silakan login kembali.' };
  }
  if (err instanceof ForbiddenError) {
    return { ok: false, message: err.message };
  }
  return {
    ok: false,
    message: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.',
  };
}

export async function saveSiteSettingsSectionAction(
  section: SettingsSectionKey,
  raw: unknown,
): Promise<SettingsActionResult> {
  try {
    const actor = await requireMenuPermission('site-settings', 'update');
    const entry = SECTION_SCHEMAS[section];
    if (!entry) return { ok: false, message: 'Bagian pengaturan tidak dikenal.' };

    const parsed = entry.schema.safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues[0]?.message ?? 'Format pengaturan tidak valid.',
      };
    }

    await db
      .insert(siteSettings)
      .values({
        key: section,
        value: parsed.data as Record<string, unknown>,
        description: entry.description,
        updatedBy: actor.userId,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: siteSettings.key,
        set: {
          value: parsed.data as Record<string, unknown>,
          description: entry.description,
          updatedBy: actor.userId,
          updatedAt: new Date(),
        },
      });

    await writeAuditLog({
      actorId: actor.userId,
      action: `settings.${section}_updated`,
      targetType: 'site_settings',
      targetId: section,
      metadata: `Updated ${section} settings`,
    });

    revalidatePath('/', 'layout');
    revalidatePath('/');
    revalidatePath('/wacana');
    revalidatePath('/admin/settings');

    return { ok: true, message: `Pengaturan "${section}" berhasil disimpan & langsung aktif.` };
  } catch (err: unknown) {
    return handleAuthErr(err);
  }
}

export async function saveStorageConfigAction(raw: unknown): Promise<SettingsActionResult> {
  try {
    const actor = await requireMenuPermission('site-settings', 'update');
    const parsed = storageConfigUpdateSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues[0]?.message ?? 'Konfigurasi penyimpanan tidak valid.',
      };
    }

    const d = parsed.data;
    const [existing] = await db
      .select()
      .from(storageConfigs)
      .where(eq(storageConfigs.id, 'default'))
      .limit(1);

    let secretEncrypted = existing?.r2SecretEncrypted ?? null;
    let secretIv = existing?.r2SecretIv ?? null;
    let secretAuthTag = existing?.r2SecretAuthTag ?? null;
    let secretMasked = existing?.r2SecretMasked ?? null;

    if (d.r2SecretAccessKey && d.r2SecretAccessKey.trim().length > 0) {
      const enc = encryptSecret(d.r2SecretAccessKey.trim());
      secretEncrypted = enc.ciphertext;
      secretIv = enc.iv;
      secretAuthTag = enc.authTag;
      secretMasked = maskApiKey(d.r2SecretAccessKey.trim());
    }

    await db
      .insert(storageConfigs)
      .values({
        id: 'default',
        activeDriver: d.activeDriver,
        r2AccountId: d.r2AccountId || null,
        r2BucketName: d.r2BucketName || null,
        r2PublicBaseUrl: d.r2PublicBaseUrl || null,
        r2AccessKeyId: d.r2AccessKeyId || null,
        r2SecretEncrypted: secretEncrypted,
        r2SecretIv: secretIv,
        r2SecretAuthTag: secretAuthTag,
        r2SecretMasked: secretMasked,
        webpQuality: d.webpQuality,
        maxUploadMb: d.maxUploadMb,
        autoFallbackLocal: d.autoFallbackLocal,
        updatedBy: actor.userId,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: storageConfigs.id,
        set: {
          activeDriver: d.activeDriver,
          r2AccountId: d.r2AccountId || null,
          r2BucketName: d.r2BucketName || null,
          r2PublicBaseUrl: d.r2PublicBaseUrl || null,
          r2AccessKeyId: d.r2AccessKeyId || null,
          r2SecretEncrypted: secretEncrypted,
          r2SecretIv: secretIv,
          r2SecretAuthTag: secretAuthTag,
          r2SecretMasked: secretMasked,
          webpQuality: d.webpQuality,
          maxUploadMb: d.maxUploadMb,
          autoFallbackLocal: d.autoFallbackLocal,
          updatedBy: actor.userId,
          updatedAt: new Date(),
        },
      });

    await writeAuditLog({
      actorId: actor.userId,
      action: 'settings.storage_updated',
      targetType: 'storage_configs',
      targetId: 'default',
      metadata: `driver=${d.activeDriver}, webpQ=${d.webpQuality}, maxMb=${d.maxUploadMb}`,
    });

    revalidatePath('/admin/settings');
    revalidatePath('/admin/media');
    return {
      ok: true,
      message: `Konfigurasi penyimpanan (${d.activeDriver.toUpperCase()}) berhasil disimpan.`,
    };
  } catch (err: unknown) {
    return handleAuthErr(err);
  }
}

export async function testR2ConnectionAction(): Promise<SettingsActionResult> {
  try {
    await requireMenuPermission('site-settings', 'update');
    return await testR2StorageConnection();
  } catch (err: unknown) {
    return handleAuthErr(err);
  }
}

export async function migrateLocalToR2Action(): Promise<StorageMigrationResult> {
  try {
    const actor = await requireMenuPermission('site-settings', 'update');
    const result = await migrateLocalMediaAssetsToR2();

    await writeAuditLog({
      actorId: actor.userId,
      action: 'storage.migrate_local_to_r2',
      targetType: 'media_assets',
      targetId: 'batch',
      metadata: `migrated=${result.migrated}, skipped=${result.skipped}, failed=${result.failed}`,
    });

    revalidatePath('/admin/settings');
    revalidatePath('/admin/media');
    return result;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal menjalankan migrasi ke R2.';
    return {
      ok: false,
      migrated: 0,
      skipped: 0,
      failed: 0,
      errors: [msg],
      message: msg,
    };
  }
}
