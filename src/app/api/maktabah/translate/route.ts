import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { maktabahPages, maktabahTranslations } from '@/db/schema';
import { getSessionOrNull } from '@/lib/dal/auth';
import {
  checkDailyQuota,
  getActiveAiConfig,
  recordAiUsage,
  translateArabicPage,
} from '@/lib/services/ai-provider';
import { enforceRateLimit } from '@/lib/security/request-limit';

const translateRequestSchema = z.object({
  pageId: z.string().trim().min(1).max(160),
  bookSlug: z.string().trim().min(1).max(160).optional(),
  textAr: z.string().trim().min(5).max(18_000),
  style: z.enum(['modern_id', 'tahqiq_pesantren']).default('modern_id'),
});

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const session = await getSessionOrNull();
    if (!session) {
      return NextResponse.json(
        { error: 'Silakan masuk terlebih dahulu untuk membuat terjemahan AI.' },
        { status: 401 },
      );
    }

    const limited = await enforceRateLimit(request, 'aiTextPerUser', session.userId);
    if (limited) return limited;

    const body: unknown = await request.json();
    const parsed = translateRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Permintaan terjemahan tidak valid.' },
        { status: 400 },
      );
    }

    // 1. Cache-first lookup from PostgreSQL (zero API cost if already translated).
    const [cached] = await db
      .select({
        translatedText: maktabahTranslations.translatedText,
        modelUsed: maktabahTranslations.modelUsed,
      })
      .from(maktabahTranslations)
      .where(
        and(
          eq(maktabahTranslations.pageId, parsed.data.pageId),
          eq(maktabahTranslations.style, parsed.data.style),
          eq(maktabahTranslations.targetLang, 'id'),
        ),
      )
      .limit(1);

    if (cached) {
      return NextResponse.json(
        { translatedText: cached.translatedText, cached: true, modelUsed: cached.modelUsed },
        { status: 200 },
      );
    }

    // 2. Load decrypted OpenAI-compatible config configured by Super Admin.
    const config = await getActiveAiConfig();
    if (!config) {
      return NextResponse.json(
        { error: 'Provider AI belum diaktifkan oleh Super Admin di /admin/settings/ai.' },
        { status: 503 },
      );
    }

    // 3. Enforce per-user daily quota.
    const withinQuota = await checkDailyQuota(session.userId, config.dailyQuotaPerUser);
    if (!withinQuota) {
      return NextResponse.json(
        { error: `Kuota harian terjemah/harakat (${config.dailyQuotaPerUser}/hari) telah tercapai.` },
        { status: 429 },
      );
    }

    const result = await translateArabicPage(config, parsed.data.textAr, parsed.data.style);

    // 4. Persist permanently if page row exists in local DB.
    const [pageRow] = await db
      .select({ id: maktabahPages.id, bookId: maktabahPages.bookId })
      .from(maktabahPages)
      .where(eq(maktabahPages.id, parsed.data.pageId))
      .limit(1);

    if (pageRow) {
      await db
        .insert(maktabahTranslations)
        .values({
          id: `tr-${randomUUID()}`,
          pageId: pageRow.id,
          style: parsed.data.style,
          targetLang: 'id',
          translatedText: result.translatedText,
          modelUsed: config.modelName,
          promptVersion: 'v1',
          generatedBy: session.userId,
          isVerified: false,
        })
        .onConflictDoNothing();
    }

    await recordAiUsage({
      userId: session.userId,
      feature: 'translate',
      bookId: pageRow?.bookId ?? null,
      pageId: pageRow?.id ?? null,
      modelUsed: config.modelName,
      promptTokens: result.promptTokens,
      completionTokens: result.completionTokens,
    });

    return NextResponse.json(
      {
        translatedText: result.translatedText,
        cached: false,
        modelUsed: config.modelName,
      },
      { status: 200 },
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menerjemahkan halaman.' },
      { status: 500 },
    );
  }
}
