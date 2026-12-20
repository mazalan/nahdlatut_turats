import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { digitizationPages, digitizationProjects } from '@/db/schema';
import { recalculateProjectCounters } from '@/lib/dal/digitization';
import { requireMenuPermission, writeAuditLog } from '@/lib/dal/rbac';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';
import { isR2Configured, verifyUploadedObjectMagicBytes } from '@/lib/storage/r2';
import { digitizationScanConfirmSchema } from '@/lib/validators/digitization';

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const actor = await requireMenuPermission('digitize', 'update');

    if (!isR2Configured()) {
      return NextResponse.json(
        { error: 'Cloudflare R2 belum dikonfigurasi di environment server.' },
        { status: 503 },
      );
    }

    const body: unknown = await request.json();
    const parsed = digitizationScanConfirmSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Konfirmasi scan tidak valid.' },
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

    const check = await verifyUploadedObjectMagicBytes(
      parsed.data.r2Key,
      parsed.data.declaredMimeType,
    );

    if (!check.valid) {
      await writeAuditLog({
        actorId: actor.userId,
        action: 'digitize.scan_rejected_magic_bytes',
        targetType: 'digitization_pages',
        targetId: parsed.data.r2Key,
        metadata: check.error ?? 'MIME mismatch',
      });
      return NextResponse.json({ error: check.error ?? 'File scan ditolak.' }, { status: 422 });
    }

    const id = `dpage-${randomUUID()}`;
    await db
      .insert(digitizationPages)
      .values({
        id,
        projectId: parsed.data.projectId,
        pageNumber: parsed.data.pageNumber,
        imageR2Key: parsed.data.r2Key,
        imageUrl: check.publicUrl,
        status: 'queued',
      })
      .onConflictDoUpdate({
        target: [digitizationPages.projectId, digitizationPages.pageNumber],
        set: {
          imageR2Key: parsed.data.r2Key,
          imageUrl: check.publicUrl,
          status: 'queued',
          errorMessage: null,
          updatedAt: new Date(),
        },
      });

    const [persisted] = await db
      .select({
        id: digitizationPages.id,
        projectId: digitizationPages.projectId,
        pageNumber: digitizationPages.pageNumber,
        imageR2Key: digitizationPages.imageR2Key,
        imageUrl: digitizationPages.imageUrl,
        status: digitizationPages.status,
        headingAr: digitizationPages.headingAr,
        matanAr: digitizationPages.matanAr,
        syarahAr: digitizationPages.syarahAr,
        footnotesAr: digitizationPages.footnotesAr,
        uncertainWords: digitizationPages.uncertainWords,
        ocrModelUsed: digitizationPages.ocrModelUsed,
        errorMessage: digitizationPages.errorMessage,
        updatedAt: digitizationPages.updatedAt,
      })
      .from(digitizationPages)
      .where(
        and(
          eq(digitizationPages.projectId, parsed.data.projectId),
          eq(digitizationPages.pageNumber, parsed.data.pageNumber),
        ),
      )
      .limit(1);

    const counters = await recalculateProjectCounters(parsed.data.projectId);

    return NextResponse.json(
      {
        page: persisted ? { ...persisted, updatedAt: persisted.updatedAt.toISOString() } : null,
        counters,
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
      { error: err instanceof Error ? err.message : 'Gagal memverifikasi scan.' },
      { status: 500 },
    );
  }
}
