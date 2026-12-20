import 'server-only';
import { readFile } from 'node:fs/promises';
import {
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { count, eq } from 'drizzle-orm';
import { db } from '@/db';
import { mediaAssets, storageConfigs } from '@/db/schema';
import { decryptSecret } from '@/lib/crypto';
import { resolveSafeLocalUploadPath } from '@/lib/media/image-utils';

export interface EffectiveStorageConfig {
  activeDriver: 'local' | 'r2';
  r2AccountId: string | null;
  r2BucketName: string | null;
  r2PublicBaseUrl: string | null;
  r2AccessKeyId: string | null;
  r2SecretAccessKey: string | null;
  hasR2Credentials: boolean;
  webpQuality: number;
  maxUploadMb: number;
  autoFallbackLocal: boolean;
}

export interface PublicStorageConfigSummary {
  activeDriver: 'local' | 'r2';
  r2AccountId: string;
  r2BucketName: string;
  r2PublicBaseUrl: string;
  r2AccessKeyId: string;
  r2SecretMasked: string | null;
  hasR2Secret: boolean;
  webpQuality: number;
  maxUploadMb: number;
  autoFallbackLocal: boolean;
  localAssetsCount: number;
  r2AssetsCount: number;
  envHasR2: boolean;
}

export async function getEffectiveStorageConfig(): Promise<EffectiveStorageConfig> {
  const envAccountId = process.env.R2_ACCOUNT_ID?.trim() || null;
  const envBucket = process.env.R2_BUCKET_NAME?.trim() || null;
  const envAccessKey = process.env.R2_ACCESS_KEY_ID?.trim() || null;
  const envSecret = process.env.R2_SECRET_ACCESS_KEY?.trim() || null;
  const envPublicBase = process.env.R2_PUBLIC_BASE_URL?.trim() || null;

  try {
    const [row] = await db
      .select()
      .from(storageConfigs)
      .where(eq(storageConfigs.id, 'default'))
      .limit(1);

    if (row) {
      let secret = envSecret;
      if (row.r2SecretEncrypted && row.r2SecretIv && row.r2SecretAuthTag) {
        try {
          secret = decryptSecret({
            ciphertext: row.r2SecretEncrypted,
            iv: row.r2SecretIv,
            authTag: row.r2SecretAuthTag,
          });
        } catch {
          secret = envSecret;
        }
      }

      const accountId = row.r2AccountId?.trim() || envAccountId;
      const bucket = row.r2BucketName?.trim() || envBucket;
      const accessKeyId = row.r2AccessKeyId?.trim() || envAccessKey;
      const publicBaseUrl =
        row.r2PublicBaseUrl?.trim() ||
        envPublicBase ||
        (accountId ? `https://pub-${accountId}.r2.dev` : null);

      const hasR2 = Boolean(accountId && bucket && accessKeyId && secret);

      return {
        activeDriver: row.activeDriver,
        r2AccountId: accountId,
        r2BucketName: bucket,
        r2PublicBaseUrl: publicBaseUrl ? publicBaseUrl.replace(/\/+$/, '') : null,
        r2AccessKeyId: accessKeyId,
        r2SecretAccessKey: secret,
        hasR2Credentials: hasR2,
        webpQuality: Math.min(95, Math.max(60, row.webpQuality)),
        maxUploadMb: Math.min(35, Math.max(1, row.maxUploadMb)),
        autoFallbackLocal: row.autoFallbackLocal,
      };
    }
  } catch {
    // Graceful fallback before migration 0011 is applied
  }

  const hasEnvR2 = Boolean(envAccountId && envBucket && envAccessKey && envSecret);
  return {
    activeDriver: hasEnvR2 ? 'r2' : 'local',
    r2AccountId: envAccountId,
    r2BucketName: envBucket,
    r2PublicBaseUrl:
      (envPublicBase || (envAccountId ? `https://pub-${envAccountId}.r2.dev` : null))?.replace(
        /\/+$/,
        '',
      ) ?? null,
    r2AccessKeyId: envAccessKey,
    r2SecretAccessKey: envSecret,
    hasR2Credentials: hasEnvR2,
    webpQuality: 84,
    maxUploadMb: 15,
    autoFallbackLocal: true,
  };
}

export async function getPublicStorageSummary(): Promise<PublicStorageConfigSummary> {
  const effective = await getEffectiveStorageConfig();
  const envHasR2 = Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_BUCKET_NAME &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY,
  );

  let localAssetsCount = 0;
  let r2AssetsCount = 0;
  let masked: string | null = null;

  try {
    const [[row], [localRow], [r2Row]] = await Promise.all([
      db
        .select({ r2SecretMasked: storageConfigs.r2SecretMasked })
        .from(storageConfigs)
        .where(eq(storageConfigs.id, 'default'))
        .limit(1)
        .catch(() => []),
      db
        .select({ total: count() })
        .from(mediaAssets)
        .where(eq(mediaAssets.storageDriver, 'local'))
        .catch(() => [{ total: 0 }]),
      db
        .select({ total: count() })
        .from(mediaAssets)
        .where(eq(mediaAssets.storageDriver, 'r2'))
        .catch(() => [{ total: 0 }]),
    ]);

    masked = row?.r2SecretMasked ?? null;
    localAssetsCount = Number(localRow?.total ?? 0);
    r2AssetsCount = Number(r2Row?.total ?? 0);
  } catch {
    // ignore pre-migration errors
  }

  return {
    activeDriver: effective.activeDriver,
    r2AccountId: effective.r2AccountId ?? '',
    r2BucketName: effective.r2BucketName ?? '',
    r2PublicBaseUrl: effective.r2PublicBaseUrl ?? '',
    r2AccessKeyId: effective.r2AccessKeyId ?? '',
    r2SecretMasked: masked,
    hasR2Secret: Boolean(effective.r2SecretAccessKey),
    webpQuality: effective.webpQuality,
    maxUploadMb: effective.maxUploadMb,
    autoFallbackLocal: effective.autoFallbackLocal,
    localAssetsCount,
    r2AssetsCount,
    envHasR2,
  };
}

export function createR2ClientFromConfig(cfg: EffectiveStorageConfig): {
  client: S3Client;
  bucket: string;
  publicBaseUrl: string;
} {
  if (!cfg.r2AccountId || !cfg.r2BucketName || !cfg.r2AccessKeyId || !cfg.r2SecretAccessKey) {
    throw new Error('Kredensial Cloudflare R2 belum lengkap.');
  }

  const publicBaseUrl = (
    cfg.r2PublicBaseUrl || `https://pub-${cfg.r2AccountId}.r2.dev`
  ).replace(/\/+$/, '');

  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${cfg.r2AccountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: cfg.r2AccessKeyId,
      secretAccessKey: cfg.r2SecretAccessKey,
    },
  });

  return { client, bucket: cfg.r2BucketName, publicBaseUrl };
}

export async function testR2StorageConnection(): Promise<{ ok: boolean; message: string }> {
  try {
    const cfg = await getEffectiveStorageConfig();
    const { client, bucket } = createR2ClientFromConfig(cfg);
    await client.send(new HeadBucketCommand({ Bucket: bucket }));
    return { ok: true, message: `Koneksi ke bucket Cloudflare R2 "${bucket}" berhasil!` };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal terhubung ke Cloudflare R2.';
    return { ok: false, message: msg };
  }
}

export interface StorageMigrationResult {
  ok: boolean;
  migrated: number;
  skipped: number;
  failed: number;
  errors: string[];
  message: string;
}

export async function migrateLocalMediaAssetsToR2(): Promise<StorageMigrationResult> {
  const cfg = await getEffectiveStorageConfig();
  if (!cfg.hasR2Credentials) {
    return {
      ok: false,
      migrated: 0,
      skipped: 0,
      failed: 0,
      errors: ['Kredensial Cloudflare R2 belum lengkap.'],
      message: 'Isi dan simpan kredensial Cloudflare R2 terlebih dahulu sebelum migrasi.',
    };
  }

  const { client, bucket, publicBaseUrl } = createR2ClientFromConfig(cfg);

  const localRows = await db
    .select({
      id: mediaAssets.id,
      r2Key: mediaAssets.r2Key,
      mimeType: mediaAssets.mimeType,
      fileName: mediaAssets.fileName,
    })
    .from(mediaAssets)
    .where(eq(mediaAssets.storageDriver, 'local'))
    .limit(500);

  if (localRows.length === 0) {
    return {
      ok: true,
      migrated: 0,
      skipped: 0,
      failed: 0,
      errors: [],
      message: 'Tidak ada berkas lokal yang perlu dimigrasi ke R2.',
    };
  }

  let migrated = 0;
  let skipped = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const row of localRows) {
    const localPath = resolveSafeLocalUploadPath(row.r2Key.split('/'));
    if (!localPath) {
      skipped += 1;
      continue;
    }

    try {
      const fileBuf = await readFile(localPath);
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: row.r2Key,
          Body: fileBuf,
          ContentType: row.mimeType || 'image/webp',
          ContentLength: fileBuf.byteLength,
          CacheControl: 'public, max-age=31536000, immutable',
        }),
      );

      // Verify uploaded object exists in R2 before switching DB pointer
      await client.send(new HeadObjectCommand({ Bucket: bucket, Key: row.r2Key }));

      await db
        .update(mediaAssets)
        .set({
          url: `${publicBaseUrl}/${row.r2Key}`,
          storageDriver: 'r2',
        })
        .where(eq(mediaAssets.id, row.id));

      migrated += 1;
    } catch (err: unknown) {
      failed += 1;
      const msg = err instanceof Error ? err.message : 'Kesalahan tidak diketahui';
      errors.push(`${row.fileName}: ${msg}`);
    }
  }

  return {
    ok: failed === 0,
    migrated,
    skipped,
    failed,
    errors: errors.slice(0, 10),
    message: `Migrasi selesai: ${migrated} berkas pindah ke R2, ${skipped} dilewati, ${failed} gagal. Tautan lama tetap aman lewat redirect otomatis.`,
  };
}
