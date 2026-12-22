import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { digitizationPages, digitizationProjects } from '@/db/schema';
import { recalculateProjectCounters } from '@/lib/dal/digitization';
import { requireMenuPermission, writeAuditLog } from '@/lib/dal/rbac';
import { resolveSafeLocalUploadPath } from '@/lib/media/image-utils';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';
import { rejectOversizedBody } from '@/lib/security/body-limit';
import { enforceRateLimit } from '@/lib/security/request-limit';

const MAX_SCAN_UPLOAD_BYTES = 12 * 1024 * 1024;

function detectScanMagicMime(buf: Buffer): 'image/webp' | 'image/jpeg' | 'image/png' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

const MIME_TO_EXT: Readonly<Record<'image/webp' | 'image/jpeg' | 'image/png', string>> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
};

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const actor = await requireMenuPermission('digitize', 'update');
    const limited = await enforceRateLimit(request, 'uploadPerUser', actor.userId);
    if (limited) return limited;
    const oversized = rejectOversizedBody(request, MAX_SCAN_UPLOAD_BYTES);
    if (oversized) return oversized;
    const formData = await request.formData();

    const projectId = String(formData.get('projectId') ?? '').trim();
    const pageNumber = Number(formData.get('pageNumber') ?? 0);
    const file = formData.get('file');

    if (!projectId || !Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > 2000) {
      return NextResponse.json({ error: 'Parameter proyek atau nomor halaman tidak valid.' }, { status: 400 });
    }
    if (!(file instanceof File) || file.size === 0 || file.size > MAX_SCAN_UPLOAD_BYTES) {
      return NextResponse.json({ error: 'File scan wajib diisi (maks 12MB).' }, { status: 400 });
    }

    const [project] = await db
      .select({ id: digitizationProjects.id })
      .from(digitizationProjects)
      .where(eq(digitizationProjects.id, projectId))
      .limit(1);

    if (!project) {
      return NextResponse.json({ error: 'Proyek digitalisasi tidak ditemukan.' }, { status: 404 });
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const detectedMime = detectScanMagicMime(buf);
    if (!detectedMime) {
      await writeAuditLog({
        actorId: actor.userId,
        action: 'digitize.local_scan_rejected',
        targetType: 'digitization_pages',
        targetId: projectId,
        metadata: `Invalid magic bytes for page ${pageNumber}`,
      });
      return NextResponse.json(
        { error: 'File ditolak: magic bytes bukan gambar WebP/JPG/PNG valid.' },
        { status: 422 },
      );
    }

    const now = new Date();
    const ym = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const storageKey = `local/digitize/${ym}/${randomUUID()}.${MIME_TO_EXT[detectedMime]}`;
    const safeAbsPath = resolveSafeLocalUploadPath(storageKey.split('/'));
    if (!safeAbsPath) {
      return NextResponse.json({ error: 'Path penyimpanan lokal tidak valid.' }, { status: 400 });
    }

    await mkdir(path.dirname(safeAbsPath), { recursive: true });
    await writeFile(safeAbsPath, buf);

    const publicUrl = `/api/media/file/${storageKey}`;
    const id = `dpage-${randomUUID()}`;

    await db
      .insert(digitizationPages)
      .values({
        id,
        projectId,
        pageNumber,
        imageR2Key: storageKey,
        imageUrl: publicUrl,
        status: 'queued',
      })
      .onConflictDoUpdate({
        target: [digitizationPages.projectId, digitizationPages.pageNumber],
        set: {
          imageR2Key: storageKey,
          imageUrl: publicUrl,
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
        unifiedTextAr: digitizationPages.unifiedTextAr,
        rawOcrSnapshot: digitizationPages.rawOcrSnapshot,
        catchwordAr: digitizationPages.catchwordAr,
        apparatusNotes: digitizationPages.apparatusNotes,
        regionAnnotations: digitizationPages.regionAnnotations,
        uncertainWords: digitizationPages.uncertainWords,
        ocrModelUsed: digitizationPages.ocrModelUsed,
        errorMessage: digitizationPages.errorMessage,
        updatedAt: digitizationPages.updatedAt,
      })
      .from(digitizationPages)
      .where(
        and(eq(digitizationPages.projectId, projectId), eq(digitizationPages.pageNumber, pageNumber)),
      )
      .limit(1);

    const counters = await recalculateProjectCounters(projectId);

    return NextResponse.json(
      {
        page: persisted
          ? {
              ...persisted,
              apparatusNotes: Array.isArray(persisted.apparatusNotes) ? persisted.apparatusNotes : [],
              regionAnnotations: Array.isArray(persisted.regionAnnotations) ? persisted.regionAnnotations : [],
              uncertainWords: Array.isArray(persisted.uncertainWords) ? persisted.uncertainWords : [],
              updatedAt: persisted.updatedAt.toISOString(),
            }
          : null,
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
      { error: err instanceof Error ? err.message : 'Gagal mengunggah halaman scan lokal.' },
      { status: 500 },
    );
  }
}
