import 'server-only';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import sharp from 'sharp';
import {
  computeSavedPercent,
  detectSupportedImageMagic,
  resolveSafeLocalUploadPath,
} from '@/lib/media/image-utils';
import { createR2ClientFromConfig, getEffectiveStorageConfig } from '@/lib/storage/config';

export { computeSavedPercent, detectSupportedImageMagic, resolveSafeLocalUploadPath };

export type ImageUploadPreset = 'headline' | 'editorial' | 'avatar' | 'free';

export interface OptimizedImageResult {
  r2Key: string;
  url: string;
  fileName: string;
  mimeType: 'image/webp';
  originalBytes: number;
  sizeBytes: number;
  savedPercent: number;
  width: number;
  height: number;
  blurDataUrl: string;
  storageDriver: 'r2' | 'local';
}

const PRESET_MAX_BOUNDS: Readonly<Record<ImageUploadPreset, { width: number; height: number }>> = {
  headline: { width: 1600, height: 1000 },
  editorial: { width: 1440, height: 1440 },
  avatar: { width: 640, height: 640 },
  free: { width: 1800, height: 1800 },
};

export const MAX_RAW_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

function sanitizeBaseName(fileName: string): string {
  const base = fileName.replace(/\.[^/.]+$/, '');
  const clean = base
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  return `${clean || 'gambar'}.webp`;
}

export async function optimizeAndStoreImage(params: {
  buffer: Buffer;
  originalFileName: string;
  preset: ImageUploadPreset;
  reportedOriginalBytes?: number;
}): Promise<OptimizedImageResult> {
  const storageCfg = await getEffectiveStorageConfig();
  const maxBytes = Math.min(MAX_RAW_UPLOAD_BYTES, storageCfg.maxUploadMb * 1024 * 1024);

  if (params.buffer.byteLength === 0) {
    throw new Error('Berkas gambar kosong.');
  }
  if (params.buffer.byteLength > maxBytes) {
    throw new Error(`Ukuran berkas melebihi batas maksimum ${storageCfg.maxUploadMb} MB.`);
  }

  const detectedMime = detectSupportedImageMagic(new Uint8Array(params.buffer.subarray(0, 16)));
  if (!detectedMime) {
    throw new Error(
      'Format gambar tidak valid atau ditolak (hanya JPEG, PNG, WebP, GIF, dan AVIF asli yang diizinkan).',
    );
  }

  const bounds = PRESET_MAX_BOUNDS[params.preset];

  // 1. Rotate by EXIF, resize within bounds, convert to crisp WebP, strip ALL EXIF/GPS by default
  const pipeline = sharp(params.buffer, { limitInputPixels: 50_000_000 })
    .rotate()
    .resize({
      width: bounds.width,
      height: bounds.height,
      fit: 'inside',
      withoutEnlargement: true,
    });

  const effectiveQuality = Math.max(84, Math.min(95, storageCfg.webpQuality || 86));
  const { data: webpBuffer, info } = await pipeline
    .webp({ quality: effectiveQuality, effort: 5, smartSubsample: true })
    .toBuffer({ resolveWithObject: true });

  // 2. Tiny 16px LQIP blur placeholder
  const lqipBuffer = await sharp(webpBuffer)
    .resize({ width: 16, fit: 'inside' })
    .webp({ quality: 35 })
    .toBuffer();
  const blurDataUrl = `data:image/webp;base64,${lqipBuffer.toString('base64')}`;

  const now = new Date();
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const objectKey = `media/${year}/${month}/${randomUUID()}.webp`;
  const cleanFileName = sanitizeBaseName(params.originalFileName);
  const originalBytes = Math.max(
    params.buffer.byteLength,
    params.reportedOriginalBytes ?? params.buffer.byteLength,
  );
  const savedPercent = computeSavedPercent(originalBytes, webpBuffer.byteLength);

  // 3. Upload to Cloudflare R2 if selected & configured; otherwise store in safe local storage
  if (storageCfg.activeDriver === 'r2' && storageCfg.hasR2Credentials) {
    try {
      const { client, bucket, publicBaseUrl } = createR2ClientFromConfig(storageCfg);
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: objectKey,
          Body: webpBuffer,
          ContentType: 'image/webp',
          ContentLength: webpBuffer.byteLength,
          CacheControl: 'public, max-age=31536000, immutable',
        }),
      );

      return {
        r2Key: objectKey,
        url: `${publicBaseUrl}/${objectKey}`,
        fileName: cleanFileName,
        mimeType: 'image/webp',
        originalBytes,
        sizeBytes: webpBuffer.byteLength,
        savedPercent,
        width: info.width,
        height: info.height,
        blurDataUrl,
        storageDriver: 'r2',
      };
    } catch (err) {
      if (!storageCfg.autoFallbackLocal) {
        throw err;
      }
      // Fall through cleanly to local storage when fallback is enabled
    }
  }

  // Local safe fallback
  const destPath = resolveSafeLocalUploadPath(objectKey.split('/'));
  if (!destPath) {
    throw new Error('Jalur penyimpanan lokal tidak valid.');
  }
  await mkdir(path.dirname(destPath), { recursive: true });
  await writeFile(destPath, webpBuffer);

  return {
    r2Key: objectKey,
    url: `/api/media/file/${objectKey}`,
    fileName: cleanFileName,
    mimeType: 'image/webp',
    originalBytes,
    sizeBytes: webpBuffer.byteLength,
    savedPercent,
    width: info.width,
    height: info.height,
    blurDataUrl,
    storageDriver: 'local',
  };
}
