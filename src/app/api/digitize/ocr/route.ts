import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { digitizationPages } from '@/db/schema';
import { requireMenuPermission } from '@/lib/dal/rbac';
import { enqueueOcrPages } from '@/lib/digitization/ocr-queue';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';
import { enforceRateLimit } from '@/lib/security/request-limit';

export const maxDuration = 60;

const ocrEnqueueSchema = z.union([
  z.object({
    pageId: z.string().trim().min(3).max(120),
  }),
  z.object({
    projectId: z.string().trim().min(3).max(120),
    mode: z.enum(['batch']).optional(),
    pageIds: z.array(z.string().trim().min(3).max(120)).max(500).optional(),
  }),
]);

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const actor = await requireMenuPermission('digitize', 'update');
    const limited = await enforceRateLimit(request, 'digitizeAiPerUser', actor.userId);
    if (limited) return limited;

    const body: unknown = await request.json();
    const parsed = ocrEnqueueSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Permintaan OCR tidak valid.' },
        { status: 400 },
      );
    }

    let projectId: string;
    let pageIds: string[] | undefined;

    if ('pageId' in parsed.data) {
      const [row] = await db
        .select({ id: digitizationPages.id, projectId: digitizationPages.projectId })
        .from(digitizationPages)
        .where(eq(digitizationPages.id, parsed.data.pageId))
        .limit(1);

      if (!row) {
        return NextResponse.json({ error: 'Halaman scan tidak ditemukan.' }, { status: 404 });
      }
      projectId = row.projectId;
      pageIds = [row.id];
    } else {
      projectId = parsed.data.projectId;
      pageIds = parsed.data.pageIds;
    }

    const result = await enqueueOcrPages({
      projectId,
      pageIds,
      actorUserId: actor.userId,
      roleLevel: actor.roleLevel,
    });

    if (result.queuedCount === 0 && !result.snapshot.running) {
      return NextResponse.json(
        {
          accepted: false,
          queuedCount: 0,
          queue: result.snapshot,
          message: 'Tidak ada halaman yang perlu diproses OCR.',
        },
        { status: 200 },
      );
    }

    return NextResponse.json(
      {
        accepted: true,
        queuedCount: result.queuedCount,
        queue: result.snapshot,
      },
      { status: 202 },
    );
  } catch (err: unknown) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: 'Sesi tidak valid.' }, { status: 401 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : 'Gagal memulai proses background OCR.';
    const status = /Kuota harian/i.test(message)
      ? 429
      : /belum diaktifkan/i.test(message)
        ? 503
        : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
