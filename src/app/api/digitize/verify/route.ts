import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireMenuPermission } from '@/lib/dal/rbac';
import {
  openSourcePageForInspection,
  verifyClaimAgainstCorpus,
} from '@/lib/digitization/tahqiq-rag';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';
import { enforceRateLimit } from '@/lib/security/request-limit';

const verifySearchSchema = z.object({
  action: z.literal('search').default('search'),
  query: z.string().trim().min(2, 'Masukkan minimal 2 karakter kueri verifikasi').max(300),
  scope: z.enum(['all', 'hadis', 'tafsir', 'fikih', 'tarajim', 'lughah']).default('all'),
});

const openSourceSchema = z.object({
  action: z.literal('open'),
  provider: z.enum(['shamela', 'turath', 'local']),
  bookId: z.number().int().positive().nullable().optional(),
  pageId: z.number().int().positive().nullable().optional(),
  bookSlug: z.string().trim().max(180).nullable().optional(),
});

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const actor = await requireMenuPermission('digitize', 'view');
    const limited = await enforceRateLimit(request, 'digitizeAiPerUser', actor.userId);
    if (limited) return limited;
    const body = (await request.json()) as { action?: string };

    if (body?.action === 'open') {
      const parsed = openSourceSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? 'Parameter sumber tidak valid.' },
          { status: 400 },
        );
      }
      const page = await openSourcePageForInspection(parsed.data);
      if (!page) {
        return NextResponse.json(
          { error: 'Halaman sumber tidak tersedia dari provider saat ini.' },
          { status: 404 },
        );
      }
      return NextResponse.json({ page }, { status: 200 });
    }

    const parsed = verifySearchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Kueri verifikasi tidak valid.' },
        { status: 400 },
      );
    }

    const result = await verifyClaimAgainstCorpus({
      query: parsed.data.query,
      scope: parsed.data.scope,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (err: unknown) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: 'Sesi tidak valid.' }, { status: 401 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menjalankan verifikasi korpus.' },
      { status: 500 },
    );
  }
}
