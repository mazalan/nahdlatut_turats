import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { digitizationProjects } from '@/db/schema';
import { requireMenuPermission } from '@/lib/dal/rbac';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';
import { createPresignedUploadUrl, isR2Configured } from '@/lib/storage/r2';
import { digitizationScanPresignSchema } from '@/lib/validators/digitization';

export async function POST(request: Request): Promise<NextResponse> {
  try {
    await requireMenuPermission('digitize', 'update');

    if (!isR2Configured()) {
      return NextResponse.json(
        { error: 'Cloudflare R2 belum dikonfigurasi di environment server (.env).' },
        { status: 503 },
      );
    }

    const body: unknown = await request.json();
    const parsed = digitizationScanPresignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Metadata scan tidak valid.' },
        { status: 400 },
      );
    }

    const [project] = await db
      .select({ id: digitizationProjects.id })
      .from(digitizationProjects)
      .where(eq(digitizationProjects.id, parsed.data.projectId))
      .limit(1);

    if (!project) {
      return NextResponse.json({ error: 'Proyek digitalisasi tidak ditemukan.' }, { status: 404 });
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
      { error: err instanceof Error ? err.message : 'Gagal membuat URL unggahan scan.' },
      { status: 500 },
    );
  }
}
