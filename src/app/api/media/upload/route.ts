import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { mediaAssets } from '@/db/schema';
import {
  requireAdminContext,
  writeAuditLog,
  type AuthenticatedAdminContext,
} from '@/lib/dal/rbac';
import {
  MAX_RAW_UPLOAD_BYTES,
  optimizeAndStoreImage,
  type ImageUploadPreset,
} from '@/lib/media/image-pipeline';
import { rejectOversizedBody } from '@/lib/security/body-limit';
import { authErrorResponse } from '@/lib/security/route-auth';
import { enforceRateLimit } from '@/lib/security/request-limit';

export const runtime = 'nodejs';

const VALID_PRESETS = new Set<ImageUploadPreset>(['headline', 'editorial', 'avatar', 'free']);

export async function POST(request: Request): Promise<NextResponse> {
  // Any admitted staff role may upload images for its own module (articles, ulama photos,
  // product images); every asset is stamped with `uploadedBy` for ownership-scoped listing.
  let ctx: AuthenticatedAdminContext;
  try {
    ctx = await requireAdminContext();
  } catch (err: unknown) {
    const denied = authErrorResponse(err);
    if (denied) return denied;
    throw err;
  }
  const limited = await enforceRateLimit(request, 'uploadPerUser', ctx.userId);
  if (limited) return limited;
  const oversized = rejectOversizedBody(request, MAX_RAW_UPLOAD_BYTES);
  if (oversized) return oversized;

  try {
    const formData = await request.formData();
    const fileEntry = formData.get('file');
    if (!(fileEntry instanceof File)) {
      return NextResponse.json(
        { ok: false, message: 'Berkas gambar tidak ditemukan pada form upload.' },
        { status: 400 },
      );
    }

    const rawPreset = String(formData.get('preset') ?? 'editorial') as ImageUploadPreset;
    const preset: ImageUploadPreset = VALID_PRESETS.has(rawPreset) ? rawPreset : 'editorial';
    const altText = String(formData.get('altText') ?? '').trim().slice(0, 240);
    const reportedOrigRaw = Number(formData.get('originalBytes') ?? 0);
    const reportedOriginalBytes =
      Number.isFinite(reportedOrigRaw) && reportedOrigRaw > 0 ? Math.floor(reportedOrigRaw) : undefined;

    const arrayBuffer = await fileEntry.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const result = await optimizeAndStoreImage({
      buffer,
      originalFileName: fileEntry.name || 'gambar.webp',
      preset,
      reportedOriginalBytes,
    });

    const assetId = `media-${randomUUID()}`;
    try {
      await db.insert(mediaAssets).values({
        id: assetId,
        r2Key: result.r2Key,
        url: result.url,
        fileName: result.fileName,
        mimeType: result.mimeType,
        sizeBytes: result.sizeBytes,
        originalBytes: result.originalBytes,
        width: result.width,
        height: result.height,
        blurDataUrl: result.blurDataUrl,
        storageDriver: result.storageDriver,
        altText,
        uploadedBy: ctx.userId,
      });

      await writeAuditLog({
        actorId: ctx.userId,
        action: 'media.optimized_upload',
        targetType: 'media_assets',
        targetId: assetId,
        metadata: `${result.fileName} (${result.originalBytes} -> ${result.sizeBytes} bytes, -${result.savedPercent}%, driver=${result.storageDriver})`,
      });
    } catch {
      // Even if DB insert hits pre-migration column gap, still return usable asset URL
    }

    return NextResponse.json({
      ok: true,
      asset: {
        id: assetId,
        ...result,
        altText,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal memproses gambar.';
    return NextResponse.json({ ok: false, message }, { status: 400 });
  }
}
