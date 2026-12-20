import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { digitizationPages, digitizationProjects } from '@/db/schema';
import { recalculateProjectCounters } from '@/lib/dal/digitization';
import { requireMenuPermission, writeAuditLog } from '@/lib/dal/rbac';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';
import {
  callOpenAiCompatibleVision,
  checkDailyQuota,
  getActiveAiConfig,
  recordAiUsage,
} from '@/lib/services/ai-provider';
import { isR2Configured, readR2ObjectAsDataUrl } from '@/lib/storage/r2';
import { digitizationOcrRequestSchema } from '@/lib/validators/digitization';

export async function POST(request: Request): Promise<NextResponse> {
  let targetPageId: string | null = null;
  let targetProjectId: string | null = null;

  try {
    const actor = await requireMenuPermission('digitize', 'update');

    if (!isR2Configured()) {
      return NextResponse.json(
        { error: 'Cloudflare R2 belum dikonfigurasi di environment server.' },
        { status: 503 },
      );
    }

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

    // Admin/Super Admin OCR gets higher practical batch ceiling than reader translation quota
    const ocrDailyCap = actor.roleLevel >= 80 ? Math.max(config.dailyQuotaPerUser * 10, 250) : config.dailyQuotaPerUser;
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

    const imageDataUrl = await readR2ObjectAsDataUrl(row.imageR2Key);
    const vision = await callOpenAiCompatibleVision(config, {
      scriptType: row.scriptType,
      imageDataUrl,
    });

    const [updated] = await db
      .update(digitizationPages)
      .set({
        status: 'ocr_done',
        headingAr: vision.parsed.headingAr,
        matanAr: vision.parsed.matanAr,
        syarahAr: vision.parsed.syarahAr,
        footnotesAr: vision.parsed.footnotesAr,
        uncertainWords: vision.parsed.uncertainWords,
        ocrModelUsed: vision.modelUsed,
        errorMessage: null,
        updatedAt: new Date(),
      })
      .where(eq(digitizationPages.id, row.id))
      .returning();

    const counters = await recalculateProjectCounters(row.projectId);

    await Promise.all([
      recordAiUsage({
        userId: actor.userId,
        feature: 'ocr',
        pageId: row.id,
        modelUsed: vision.modelUsed,
        promptTokens: vision.promptTokens,
        completionTokens: vision.completionTokens,
      }),
      writeAuditLog({
        actorId: actor.userId,
        action: 'digitize.ocr_completed',
        targetType: 'digitization_pages',
        targetId: row.id,
        metadata: `proj=${row.projectId}, p=${row.pageNumber}, model=${vision.modelUsed}`,
      }),
    ]);

    return NextResponse.json(
      {
        page: updated ? { ...updated, updatedAt: updated.updatedAt.toISOString() } : null,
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

    const message = err instanceof Error ? err.message : 'Gagal menjalankan Vision OCR.';

    if (targetPageId) {
      try {
        await db
          .update(digitizationPages)
          .set({ status: 'failed', errorMessage: message.slice(0, 300), updatedAt: new Date() })
          .where(eq(digitizationPages.id, targetPageId));
        if (targetProjectId) await recalculateProjectCounters(targetProjectId);
      } catch {
        // Ignore secondary failure while reporting primary error.
      }
    }

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
