import { after, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getBookHydrationProgress,
  scheduleBackgroundBookHydration,
} from '@/lib/maktabah/auto-hydrate';
import { EDITION_CODES } from '@/lib/maktabah/editions';
import { enforceRateLimit } from '@/lib/security/request-limit';

const schema = z.object({
  slug: z.string().trim().min(1).max(160),
  ed: z.enum(EDITION_CODES).optional(),
  v: z.coerce.number().int().min(1).max(200).default(1),
  trigger: z.enum(['0', '1']).optional(),
});

export async function GET(request: Request): Promise<NextResponse> {
  const limited = await enforceRateLimit(request, 'maktabahPage');
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const parsed = schema.safeParse({
    slug: searchParams.get('slug') ?? '',
    ed: searchParams.get('ed') ?? undefined,
    v: searchParams.get('v') ?? 1,
    trigger: searchParams.get('trigger') ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json({ error: 'Parameter tidak valid.' }, { status: 400 });
  }

  const progress = await getBookHydrationProgress(
    parsed.data.slug,
    parsed.data.ed,
    parsed.data.v,
  );
  if (!progress) {
    return NextResponse.json({ error: 'Kitab tidak ditemukan.' }, { status: 404 });
  }

  if (parsed.data.trigger === '1' && progress.status === 'idle') {
    after(async () => {
      await scheduleBackgroundBookHydration(
        parsed.data.slug,
        parsed.data.ed,
        parsed.data.v,
      );
    });
    return NextResponse.json({ ...progress, status: 'hydrating' }, { status: 200 });
  }

  return NextResponse.json(progress, {
    status: 200,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
