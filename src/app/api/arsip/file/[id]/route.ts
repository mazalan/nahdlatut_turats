import { NextResponse } from 'next/server';
import { readArchiveObjectBuffer } from '@/lib/archive/storage';
import { getArchiveItemAuthorized } from '@/lib/dal/archive';
import { requireMenuPermission, writeAuditLog } from '@/lib/dal/rbac';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';

export const runtime = 'nodejs';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: RouteContext): Promise<NextResponse> {
  try {
    const { id } = await context.params;
    if (!id || id.length > 120) {
      return NextResponse.json({ error: 'ID arsip tidak valid.' }, { status: 400 });
    }

    const url = new URL(request.url);
    const variantParam = url.searchParams.get('variant') ?? 'view';
    const wantDownload = url.searchParams.get('download') === '1';
    const variant: 'thumb' | 'view' | 'original' =
      variantParam === 'thumb' || variantParam === 'original' ? variantParam : 'view';

    const actor = await requireMenuPermission('arsip', 'view');
    const accessAction = variant === 'original' || wantDownload ? 'download' : 'view';

    const authorized = await getArchiveItemAuthorized(
      {
        userId: actor.userId,
        roleId: actor.roleId,
        roleLevel: actor.roleLevel,
        isSuperAdmin: actor.roleLevel >= 100 || actor.role === 'super_admin',
      },
      id,
      accessAction,
    );

    if (!authorized) {
      return NextResponse.json(
        { error: 'Berkas arsip tidak ditemukan atau Anda tidak memiliki izin akses.' },
        { status: 403 },
      );
    }

    const { item } = authorized;

    let targetKey = item.masterKey;
    let contentType = item.mimeType;

    if (variant === 'thumb' && item.thumbKey) {
      targetKey = item.thumbKey;
      contentType = 'image/webp';
    } else if (variant === 'view' && item.previewKey) {
      targetKey = item.previewKey;
      contentType = 'image/webp';
    }

    const buffer = await readArchiveObjectBuffer(targetKey, item.storageDriver);

    if (variant === 'original' || wantDownload) {
      await writeAuditLog({
        actorId: actor.userId,
        action: 'archive.master_downloaded',
        targetType: 'archive_items',
        targetId: item.id,
        metadata: `variant=${variant}, file=${item.originalFileName}, sha256=${item.masterSha256.slice(0, 12)}`,
      });
    }

    const safeFileName = item.originalFileName.replace(/["\\\r\n]/g, '_');
    const disposition =
      wantDownload || (item.kind === 'pdf' && variant === 'original')
        ? `attachment; filename="${safeFileName}"`
        : `inline; filename="${safeFileName}"`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(buffer.byteLength),
        'Content-Disposition': disposition,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=300, must-revalidate',
      },
    });
  } catch (err: unknown) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: 'Sesi tidak valid.' }, { status: 401 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal membaca berkas arsip.' },
      { status: 404 },
    );
  }
}
