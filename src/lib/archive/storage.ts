import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import sharp from 'sharp';
import type { ArchiveExifMetadata } from '@/db/schema';
import { detectArchiveMagicBytes, type DetectedArchiveFormat } from '@/lib/archive/utils';
import { resolveSafeLocalUploadPath } from '@/lib/media/image-utils';
import { createR2ClientFromConfig, getEffectiveStorageConfig } from '@/lib/storage/config';

export interface StoredArchiveTiers {
  detected: DetectedArchiveFormat;
  masterKey: string;
  masterSizeBytes: number;
  masterSha256: string;
  previewKey: string | null;
  previewSizeBytes: number | null;
  thumbKey: string | null;
  thumbSizeBytes: number | null;
  width: number | null;
  height: number | null;
  blurDataUrl: string | null;
  exif: ArchiveExifMetadata;
  storageDriver: 'local' | 'r2';
}

async function putObjectBytes(
  key: string,
  body: Buffer,
  contentType: string,
  driverPreference: 'local' | 'r2',
): Promise<'local' | 'r2'> {
  const storageCfg = await getEffectiveStorageConfig();
  if (driverPreference === 'r2' && storageCfg.hasR2Credentials) {
    try {
      const { client, bucket } = createR2ClientFromConfig(storageCfg);
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
          ContentLength: body.byteLength,
          CacheControl: 'private, max-age=0, no-store',
        }),
      );
      return 'r2';
    } catch (err) {
      if (!storageCfg.autoFallbackLocal) throw err;
    }
  }

  const absPath = resolveSafeLocalUploadPath(key.split('/'));
  if (!absPath) throw new Error('Jalur penyimpanan arsip lokal tidak valid.');
  await mkdir(path.dirname(absPath), { recursive: true });
  await writeFile(absPath, body);
  return 'local';
}

export async function readArchiveObjectBuffer(
  key: string,
  driver: 'local' | 'r2',
): Promise<Buffer> {
  if (driver === 'r2') {
    const storageCfg = await getEffectiveStorageConfig();
    if (storageCfg.hasR2Credentials) {
      const { client, bucket } = createR2ClientFromConfig(storageCfg);
      const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      const arr = res.Body ? await res.Body.transformToByteArray() : new Uint8Array();
      return Buffer.from(arr);
    }
  }

  const absPath = resolveSafeLocalUploadPath(key.split('/'));
  if (!absPath) throw new Error('Kunci file arsip tidak valid.');
  return readFile(absPath);
}

export async function deleteArchiveObject(
  key: string | null | undefined,
  driver: 'local' | 'r2',
): Promise<void> {
  if (!key) return;
  if (driver === 'r2') {
    const storageCfg = await getEffectiveStorageConfig();
    if (storageCfg.hasR2Credentials) {
      const { client, bucket } = createR2ClientFromConfig(storageCfg);
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
      return;
    }
  }

  const absPath = resolveSafeLocalUploadPath(key.split('/'));
  if (!absPath) return;
  try {
    await unlink(absPath);
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException | null)?.code !== 'ENOENT') {
      throw err;
    }
  }
}

export async function storeArchiveFileThreeTier(params: {
  buffer: Buffer;
  maxFileSizeMb: number;
  previewWebpQuality: number;
  previewMaxPx: number;
}): Promise<StoredArchiveTiers> {
  const maxBytes = Math.max(5, Math.min(200, params.maxFileSizeMb)) * 1024 * 1024;
  if (params.buffer.byteLength === 0) {
    throw new Error('Berkas kosong.');
  }
  if (params.buffer.byteLength > maxBytes) {
    throw new Error(`Ukuran berkas melebihi batas arsip saat ini (${params.maxFileSizeMb} MB).`);
  }

  const detected = detectArchiveMagicBytes(new Uint8Array(params.buffer.subarray(0, 16)));
  if (!detected) {
    throw new Error(
      'Format berkas ditolak. Hanya JPG, PNG, WebP, GIF, AVIF, TIFF, HEIC, dan PDF asli yang diizinkan.',
    );
  }

  const masterSha256 = createHash('sha256').update(params.buffer).digest('hex');
  const storageCfg = await getEffectiveStorageConfig();
  const preferredDriver: 'local' | 'r2' =
    storageCfg.activeDriver === 'r2' && storageCfg.hasR2Credentials ? 'r2' : 'local';

  const now = new Date();
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const uuid = randomUUID();
  const masterKey = `archive/${year}/${month}/master-${uuid}.${detected.ext}`;

  // Tier 1: Store bit-exact MASTER original without any recompression!
  const actualDriver = await putObjectBytes(
    masterKey,
    params.buffer,
    detected.mimeType,
    preferredDriver,
  );

  // PDF files only have master tier (served securely via authenticated route)
  if (detected.kind === 'pdf') {
    return {
      detected,
      masterKey,
      masterSizeBytes: params.buffer.byteLength,
      masterSha256,
      previewKey: null,
      previewSizeBytes: null,
      thumbKey: null,
      thumbSizeBytes: null,
      width: null,
      height: null,
      blurDataUrl: null,
      exif: {},
      storageDriver: actualDriver,
    };
  }

  // Image files: extract safe metadata & build crisp Tier 2 (4:4:4 Q92) + Tier 3 (480px thumb)
  const exif: ArchiveExifMetadata = {};
  let width: number | null = null;
  let height: number | null = null;
  let previewKey: string | null = null;
  let previewSizeBytes: number | null = null;
  let thumbKey: string | null = null;
  let thumbSizeBytes: number | null = null;
  let blurDataUrl: string | null = null;

  try {
    const meta = await sharp(params.buffer, { limitInputPixels: 120_000_000 }).metadata();
    width = meta.width ?? null;
    height = meta.height ?? null;
    if (meta.orientation) exif.orientation = meta.orientation;
    if (meta.density) exif.densityDpi = meta.density;

    // Tier 2: Crisp Zoomable Preview — WebP Q92 with chromaSubsampling 4:4:4 (NO smeared inks/dots!)
    const safeQuality = Math.min(98, Math.max(80, params.previewWebpQuality));
    const safeMaxPx = Math.min(6000, Math.max(1600, params.previewMaxPx));

    const previewBuf = await sharp(params.buffer, { limitInputPixels: 120_000_000 })
      .rotate()
      .resize({
        width: safeMaxPx,
        height: safeMaxPx,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({
        quality: safeQuality,
        smartSubsample: false,
        effort: 4,
      })
      .toBuffer();

    // Tier 3: Fast Grid Thumbnail (480px, WebP Q80)
    const thumbBuf = await sharp(previewBuf)
      .resize({ width: 480, height: 480, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80, effort: 3 })
      .toBuffer();

    // Tiny LQIP blur placeholder
    const lqipBuf = await sharp(thumbBuf)
      .resize({ width: 16, fit: 'inside' })
      .webp({ quality: 35 })
      .toBuffer();
    blurDataUrl = `data:image/webp;base64,${lqipBuf.toString('base64')}`;

    previewKey = `archive/${year}/${month}/view-${uuid}.webp`;
    thumbKey = `archive/${year}/${month}/thumb-${uuid}.webp`;

    await putObjectBytes(previewKey, previewBuf, 'image/webp', actualDriver);
    await putObjectBytes(thumbKey, thumbBuf, 'image/webp', actualDriver);

    previewSizeBytes = previewBuf.byteLength;
    thumbSizeBytes = thumbBuf.byteLength;
  } catch {
    // Exotic formats (e.g. HEIC on Linux without libheif) still safely keep bit-exact master!
    previewKey = null;
    thumbKey = null;
  }

  return {
    detected,
    masterKey,
    masterSizeBytes: params.buffer.byteLength,
    masterSha256,
    previewKey,
    previewSizeBytes,
    thumbKey,
    thumbSizeBytes,
    width,
    height,
    blurDataUrl,
    exif,
    storageDriver: actualDriver,
  };
}
