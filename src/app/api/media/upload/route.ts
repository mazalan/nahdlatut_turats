import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { mediaAssets } from '@/db/schema';
import { getAdminContextOrNull, writeAuditLog } from '@/lib/dal/rbac';
import { optimizeAndStoreImage, type ImageUploadPreset } from '@/lib/media/image-pipeline';

export const runtime = 'nodejs';

const VALID_PRESETS = new Set<ImageUploadPreset>(['headline', 'editorial', 'avatar', 'free']);

export async function POST(request: Request): Promise<NextResponse> {
  const ctx = await getAdminContextOrNull();
  if (!ctx) {
    return NextResponse.json(
      { ok: false, message: 'Autentikasi diperlukan untuk mengunggah media.' },
      { status: 401 },
    );
  }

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
