import { NextResponse } from 'next/server';
import { getDigitizationProjectWithPages } from '@/lib/dal/digitization';
import { requireMenuPermission } from '@/lib/dal/rbac';
import {
  getProjectOcrQueueSnapshot,
  recoverStaleProcessingPages,
} from '@/lib/digitization/ocr-queue';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    await requireMenuPermission('digitize', 'view');
    const url = new URL(request.url);
    const projectId = url.searchParams.get('projectId')?.trim();

    if (!projectId || projectId.length > 120) {
      return NextResponse.json({ error: 'Parameter projectId wajib diisi.' }, { status: 400 });
    }

    await recoverStaleProcessingPages(projectId);
    const data = await getDigitizationProjectWithPages(projectId);
    if (!data) {
      return NextResponse.json({ error: 'Proyek digitalisasi tidak ditemukan.' }, { status: 404 });
    }

    const queue = getProjectOcrQueueSnapshot(projectId);
    return NextResponse.json(
      {
        pages: data.pages,
        queue,
        counters: {
          totalPages: data.project.totalPages,
          processedPages: data.project.processedPages,
          reviewedPages: data.project.reviewedPages,
        },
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
      { error: err instanceof Error ? err.message : 'Gagal memuat status OCR.' },
      { status: 500 },
    );
  }
}
