import { readFile } from 'node:fs/promises';
import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { digitizationPages, digitizationProjects } from '@/db/schema';
import { recalculateProjectCounters } from '@/lib/dal/digitization';
import { requireMenuPermission, writeAuditLog } from '@/lib/dal/rbac';
import { resolveSafeLocalUploadPath } from '@/lib/media/image-utils';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';
import {
  callOpenAiCompatibleVision,
  checkDailyQuota,
  getActiveAiConfig,
  recordAiUsage,
} from '@/lib/services/ai-provider';
import { isR2Configured, readR2ObjectAsDataUrl } from '@/lib/storage/r2';
import {
  composeUnifiedArabicText,
  digitizationOcrRequestSchema,
} from '@/lib/validators/digitization';

export const maxDuration = 180;

async function loadScanImageDataUrl(storageKey: string): Promise<string> {
  if (storageKey.startsWith('local/')) {
    const absPath = resolveSafeLocalUploadPath(storageKey.split('/'));
    if (!absPath) {
      throw new Error('Path file lokal tidak valid.');
    }
    const buf = await readFile(absPath);
    const ext = storageKey.split('.').pop()?.toLowerCase();
    const mime = ext === 'png' ? 'image/png' : ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'image/webp';
    return `data:${mime};base64,${buf.toString('base64')}`;
  }
  if (!isR2Configured()) {
    throw new Error('File berada di R2 tetapi kredensial R2 belum dikonfigurasi.');
  }
  return readR2ObjectAsDataUrl(storageKey);
}

export async function POST(request: Request): Promise<NextResponse> {
  let targetPageId: string | null = null;
  let targetProjectId: string | null = null;

  try {
    const actor = await requireMenuPermission('digitize', 'update');

    const body: unknown = await request.json();
    const parsed = digitizationOcrRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Permintaan OCR tidak valid.' },
        { status: 400 },
      );
    }

    const [row] = await db
      .select({
        id: digitizationPages.id,
        projectId: digitizationPages.projectId,
        pageNumber: digitizationPages.pageNumber,
        imageR2Key: digitizationPages.imageR2Key,
        scriptType: digitizationProjects.scriptType,
      })
      .from(digitizationPages)
      .innerJoin(digitizationProjects, eq(digitizationPages.projectId, digitizationProjects.id))
      .where(eq(digitizationPages.id, parsed.data.pageId))
      .limit(1);

    if (!row) {
      return NextResponse.json({ error: 'Halaman scan tidak ditemukan.' }, { status: 404 });
    }

    targetPageId = row.id;
    targetProjectId = row.projectId;

    const config = await getActiveAiConfig();
    if (!config) {
      return NextResponse.json(
        { error: 'Provider AI / Vision belum diaktifkan di /admin/settings/ai.' },
        { status: 503 },
      );
    }

    const ocrDailyCap =
      actor.roleLevel >= 80
        ? Math.max(config.dailyQuotaPerUser * 10, 250)
        : config.dailyQuotaPerUser;
    const withinQuota = await checkDailyQuota(actor.userId, ocrDailyCap);
    if (!withinQuota) {
      return NextResponse.json(
        { error: `Kuota harian AI (${ocrDailyCap}/hari) telah tercapai.` },
        { status: 429 },
      );
    }

    await db
      .update(digitizationPages)
      .set({ status: 'processing', errorMessage: null, updatedAt: new Date() })
      .where(eq(digitizationPages.id, row.id));

    const imageDataUrl = await loadScanImageDataUrl(row.imageR2Key);
    const vision = await callOpenAiCompatibleVision(config, {
      scriptType: row.scriptType,
      imageDataUrl,
    });

    const unified = composeUnifiedArabicText({
      headingAr: vision.parsed.headingAr,
      matanAr: vision.parsed.matanAr,
      syarahAr: vision.parsed.syarahAr,
      footnotesAr: vision.parsed.footnotesAr,
    });

    const [updated] = await db
      .update(digitizationPages)
      .set({
        status: 'ocr_done',
        headingAr: vision.parsed.headingAr,
        matanAr: vision.parsed.matanAr,
        syarahAr: vision.parsed.syarahAr,
        footnotesAr: vision.parsed.footnotesAr,
        unifiedTextAr: unified || vision.parsed.syarahAr,
        rawOcrSnapshot: unified || vision.parsed.syarahAr,
        uncertainWords: vision.parsed.uncertainWords,
        ocrModelUsed: vision.modelUsed,
        errorMessage: null,
        updatedAt: new Date(),
      })
      .where(eq(digitizationPages.id, row.id))
      .returning({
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
      });

    await recordAiUsage({
      userId: actor.userId,
      feature: 'ocr',
      bookId: row.projectId,
      pageId: row.id,
      modelUsed: vision.modelUsed,
      promptTokens: vision.promptTokens,
      completionTokens: vision.completionTokens,
    });

    const counters = await recalculateProjectCounters(row.projectId);

    await writeAuditLog({
      actorId: actor.userId,
      action: 'digitize.ocr_page',
      targetType: 'digitization_pages',
      targetId: row.id,
      metadata: `project=${row.projectId}, page=${row.pageNumber}, model=${vision.modelUsed}`,
    });

    return NextResponse.json(
      {
        page: updated
          ? {
              ...updated,
              apparatusNotes: Array.isArray(updated.apparatusNotes) ? updated.apparatusNotes : [],
              regionAnnotations: Array.isArray(updated.regionAnnotations) ? updated.regionAnnotations : [],
              uncertainWords: Array.isArray(updated.uncertainWords) ? updated.uncertainWords : [],
              updatedAt: updated.updatedAt.toISOString(),
            }
          : null,
        counters,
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

    const message = err instanceof Error ? err.message : 'Vision OCR gagal memproses halaman.';
    if (targetPageId && targetProjectId) {
      await db
        .update(digitizationPages)
        .set({ status: 'failed', errorMessage: message.slice(0, 260), updatedAt: new Date() })
        .where(eq(digitizationPages.id, targetPageId));
      await recalculateProjectCounters(targetProjectId);
    }

    return NextResponse.json({ error: message }, { status: 502 });
  }
}
