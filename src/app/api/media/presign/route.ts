import { NextResponse } from 'next/server';
import { requireMenuPermission } from '@/lib/dal/rbac';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';
import { createPresignedUploadUrl, isR2Configured } from '@/lib/storage/r2';
import { MAX_MEDIA_BYTES_BY_MIME, mediaPresignSchema } from '@/lib/validators/cms';

export async function POST(request: Request): Promise<NextResponse> {
  try {
    await requireMenuPermission('media', 'create');

    if (!isR2Configured()) {
      return NextResponse.json(
        { error: 'Cloudflare R2 belum dikonfigurasi di environment server (.env).' },
        { status: 503 },
      );
    }

    const body: unknown = await request.json();
    const parsed = mediaPresignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Metadata unggahan tidak valid.' },
        { status: 400 },
      );
    }

    const maxBytes = MAX_MEDIA_BYTES_BY_MIME[parsed.data.mimeType];
    if (parsed.data.sizeBytes > maxBytes) {
      return NextResponse.json(
        { error: `Ukuran file melebihi batas maksimum untuk ${parsed.data.mimeType}.` },
        { status: 413 },
      );
    }

    const presigned = await createPresignedUploadUrl(parsed.data.mimeType, parsed.data.sizeBytes);
    return NextResponse.json(presigned, { status: 200 });
  } catch (err: unknown) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: 'Sesi tidak valid.' }, { status: 401 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal membuat URL unggahan.' },
      { status: 500 },
    );
  }
}
