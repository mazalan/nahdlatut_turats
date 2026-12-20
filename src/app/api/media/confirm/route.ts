import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { mediaAssets } from '@/db/schema';
import { requireMenuPermission, writeAuditLog } from '@/lib/dal/rbac';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';
import { isR2Configured, verifyUploadedObjectMagicBytes } from '@/lib/storage/r2';
import { mediaConfirmSchema } from '@/lib/validators/cms';

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const actor = await requireMenuPermission('media', 'create');

    if (!isR2Configured()) {
      return NextResponse.json(
        { error: 'Cloudflare R2 belum dikonfigurasi di environment server.' },
        { status: 503 },
      );
    }

    const body: unknown = await request.json();
    const parsed = mediaConfirmSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Konfirmasi media tidak valid.' },
        { status: 400 },
      );
    }

    const check = await verifyUploadedObjectMagicBytes(
      parsed.data.r2Key,
      parsed.data.declaredMimeType,
    );

    if (!check.valid) {
      await writeAuditLog({
        actorId: actor.userId,
        action: 'media.upload_rejected_magic_bytes',
        targetType: 'media_assets',
        targetId: parsed.data.r2Key,
        metadata: check.error ?? 'MIME mismatch',
      });
      return NextResponse.json({ error: check.error ?? 'File ditolak.' }, { status: 422 });
    }

    const id = `media-${randomUUID()}`;
    await db.insert(mediaAssets).values({
      id,
      r2Key: parsed.data.r2Key,
      url: check.publicUrl,
      fileName: parsed.data.fileName,
      mimeType: parsed.data.declaredMimeType,
      sizeBytes: parsed.data.sizeBytes,
      altText: parsed.data.altText,
      uploadedBy: actor.userId,
    });

    await writeAuditLog({
      actorId: actor.userId,
      action: 'media.uploaded',
      targetType: 'media_assets',
      targetId: id,
      metadata: `${parsed.data.fileName} (${parsed.data.declaredMimeType})`,
    });

    return NextResponse.json(
      {
        id,
        r2Key: parsed.data.r2Key,
        url: check.publicUrl,
        fileName: parsed.data.fileName,
        mimeType: parsed.data.declaredMimeType,
      },
      { status: 201 },
    );
  } catch (err: unknown) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: 'Sesi tidak valid.' }, { status: 401 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memverifikasi unggahan.' },
      { status: 500 },
    );
  }
}
