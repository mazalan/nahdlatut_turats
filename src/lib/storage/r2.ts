import 'server-only';
import { randomUUID } from 'node:crypto';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { extensionForMime, verifyMagicBytes } from '@/lib/storage/magic-bytes';
import type { AllowedMediaMime } from '@/lib/validators/cms';

export interface R2PresignResult {
  uploadUrl: string;
  r2Key: string;
  publicUrl: string;
  expiresInSeconds: number;
}

export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET_NAME,
  );
}

function getR2Client(): { client: S3Client; bucket: string; publicBaseUrl: string } {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET_NAME;

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    throw new Error('Konfigurasi Cloudflare R2 belum lengkap di environment server.');
  }

  const publicBaseUrl = (
    process.env.R2_PUBLIC_BASE_URL ?? `https://pub-${accountId}.r2.dev`
  ).replace(/\/+$/, '');

  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });

  return { client, bucket, publicBaseUrl };
}

export function buildSafeR2Key(mimeType: AllowedMediaMime): string {
  const now = new Date();
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const ext = extensionForMime(mimeType);
  return `uploads/${year}/${month}/${randomUUID()}.${ext}`;
}

export function buildR2PublicUrl(r2Key: string): string {
  const accountId = process.env.R2_ACCOUNT_ID ?? 'unconfigured';
  const base = (process.env.R2_PUBLIC_BASE_URL ?? `https://pub-${accountId}.r2.dev`).replace(
    /\/+$/,
    '',
  );
  return `${base}/${r2Key}`;
}

export async function createPresignedUploadUrl(
  mimeType: AllowedMediaMime,
  sizeBytes: number,
): Promise<R2PresignResult> {
  const { client, bucket, publicBaseUrl } = getR2Client();
  const r2Key = buildSafeR2Key(mimeType);
  const expiresInSeconds = 300;

  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: r2Key,
    ContentType: mimeType,
    ContentLength: sizeBytes,
    CacheControl: 'public, max-age=31536000, immutable',
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn: expiresInSeconds });

  return {
    uploadUrl,
    r2Key,
    publicUrl: `${publicBaseUrl}/${r2Key}`,
    expiresInSeconds,
  };
}

export async function verifyUploadedObjectMagicBytes(
  r2Key: string,
  declaredMime: AllowedMediaMime,
): Promise<{ valid: boolean; publicUrl: string; error?: string }> {
  const { client, bucket, publicBaseUrl } = getR2Client();

  const res = await client.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: r2Key,
      Range: 'bytes=0-15',
    }),
  );

  const bytes = res.Body ? await res.Body.transformToByteArray() : new Uint8Array();
  const check = verifyMagicBytes(bytes, declaredMime);

  if (!check.valid) {
    // Immediately remove spoofed/invalid file from R2 storage.
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: r2Key }));
    return {
      valid: false,
      publicUrl: '',
      error: `Magic bytes tidak cocok dengan MIME ${declaredMime}. File telah dihapus otomatis.`,
    };
  }

  return {
    valid: true,
    publicUrl: `${publicBaseUrl}/${r2Key}`,
  };
}

export async function deleteR2Object(r2Key: string): Promise<void> {
  if (!isR2Configured()) return;
  const { client, bucket } = getR2Client();
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: r2Key }));
}

const MAX_VISION_FETCH_BYTES = 8 * 1024 * 1024;
const SAFE_UPLOAD_IMAGE_KEY_RE = /^uploads\/\d{4}\/\d{2}\/[0-9a-f-]+\.(jpg|png|webp)$/;

/**
 * Fetches an uploaded scan image directly from R2 via authenticated SDK
 * and returns a base64 data URL so Vision AI works even for private buckets
 * without exposing raw public URLs to SSRF or third-party hotlinking.
 */
export async function readR2ObjectAsDataUrl(r2Key: string): Promise<string> {
  if (!SAFE_UPLOAD_IMAGE_KEY_RE.test(r2Key)) {
    throw new Error('Kunci objek scan R2 tidak valid.');
  }
  const { client, bucket } = getR2Client();
  const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: r2Key }));
  if (typeof res.ContentLength === 'number' && res.ContentLength > MAX_VISION_FETCH_BYTES) {
    throw new Error('Ukuran gambar scan melebihi batas maksimum OCR (8 MB).');
  }
  const bytes = res.Body ? await res.Body.transformToByteArray() : new Uint8Array();
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_VISION_FETCH_BYTES) {
    throw new Error('Isi file scan kosong atau melebihi batas 8 MB.');
  }
  const mime = r2Key.endsWith('.png')
    ? 'image/png'
    : r2Key.endsWith('.jpg')
      ? 'image/jpeg'
      : 'image/webp';
  return `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;
}
