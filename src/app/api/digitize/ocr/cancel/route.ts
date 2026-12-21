import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireMenuPermission, writeAuditLog } from '@/lib/dal/rbac';
import { cancelOcrJobs } from '@/lib/digitization/ocr-queue';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';

const cancelSchema = z.object({
  projectId: z.string().trim().min(3).max(120),
  pageId: z.string().trim().min(3).max(120).optional(),
});

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const actor = await requireMenuPermission('digitize', 'update');

    const body: unknown = await request.json();
    const parsed = cancelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Permintaan pembatalan OCR tidak valid.' },
        { status: 400 },
      );
    }

    const result = await cancelOcrJobs({
      projectId: parsed.data.projectId,
      pageId: parsed.data.pageId,
    });

    await writeAuditLog({
      actorId: actor.userId,
      action: 'digitize.ocr_cancelled',
      targetType: parsed.data.pageId ? 'digitization_pages' : 'digitization_projects',
      targetId: parsed.data.pageId ?? parsed.data.projectId,
      metadata: `project=${parsed.data.projectId}, cancelled=${result.cancelledCount}`,
    });

    return NextResponse.json(
      {
        ok: true,
        cancelledCount: result.cancelledCount,
        queue: result.snapshot,
      },
      { status: 200 },
    );
  } catch (err: unknown) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: 'Sesi tidak valid.' }, { status: 401 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal membatalkan proses OCR.' },
      { status: 500 },
    );
  }
}
