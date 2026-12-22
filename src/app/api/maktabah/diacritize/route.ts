import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { maktabahPages } from '@/db/schema';
import { getSessionOrNull } from '@/lib/dal/auth';
import {
  checkDailyQuota,
  diacritizeArabicText,
  getActiveAiConfig,
  recordAiUsage,
} from '@/lib/services/ai-provider';
import { enforceRateLimit } from '@/lib/security/request-limit';

const diacritizeSchema = z.object({
  pageId: z.string().trim().min(1).max(160),
  textAr: z.string().trim().min(5).max(12_000),
});

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const session = await getSessionOrNull();
    if (!session) {
      return NextResponse.json(
        { error: 'Silakan masuk terlebih dahulu untuk mengaktifkan tasykil AI.' },
        { status: 401 },
      );
    }

    const limited = await enforceRateLimit(request, 'aiTextPerUser', session.userId);
    if (limited) return limited;

    const body: unknown = await request.json();
    const parsed = diacritizeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Permintaan tasykil tidak valid.' },
        { status: 400 },
      );
    }

    const [pageRow] = await db
      .select({
        id: maktabahPages.id,
        bookId: maktabahPages.bookId,
        bodyDiacritizedAr: maktabahPages.bodyDiacritizedAr,
      })
      .from(maktabahPages)
      .where(eq(maktabahPages.id, parsed.data.pageId))
      .limit(1);

    if (pageRow?.bodyDiacritizedAr) {
      return NextResponse.json(
        { diacritizedText: pageRow.bodyDiacritizedAr, cached: true },
        { status: 200 },
      );
    }

    const config = await getActiveAiConfig();
    if (!config) {
      return NextResponse.json(
        { error: 'Provider AI belum diaktifkan oleh Super Admin di /admin/settings/ai.' },
        { status: 503 },
      );
    }

    const withinQuota = await checkDailyQuota(session.userId, config.dailyQuotaPerUser);
    if (!withinQuota) {
      return NextResponse.json(
        { error: `Kuota harian (${config.dailyQuotaPerUser}/hari) telah tercapai.` },
        { status: 429 },
      );
    }

    const result = await diacritizeArabicText(config, parsed.data.textAr);

    if (pageRow) {
      await db
        .update(maktabahPages)
        .set({
          bodyDiacritizedAr: result.diacritizedText,
          updatedAt: new Date(),
        })
        .where(eq(maktabahPages.id, pageRow.id));
    }

    await recordAiUsage({
      userId: session.userId,
      feature: 'diacritize',
      bookId: pageRow?.bookId ?? null,
      pageId: pageRow?.id ?? null,
      modelUsed: config.modelName,
      promptTokens: result.promptTokens,
      completionTokens: result.completionTokens,
    });

    return NextResponse.json(
      { diacritizedText: result.diacritizedText, cached: false },
      { status: 200 },
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal menghasilkan harakat.';
    const status = msg.includes('perubahan huruf') ? 422 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
