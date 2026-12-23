import { NextResponse } from 'next/server';
import { z } from 'zod';
import { EDITION_CODES } from '@/lib/maktabah/editions';
import { getCachedPagesBatch } from '@/lib/maktabah/reader-service';
import { enforceRateLimit } from '@/lib/security/request-limit';

const schema = z.object({
  slug: z.string().trim().min(1).max(160),
  v: z.coerce.number().int().min(1).max(200).default(1),
  ed: z.enum(EDITION_CODES).optional(),
  from: z.coerce.number().int().min(1).max(50_000).default(1),
  to: z.coerce.number().int().min(1).max(50_000).default(120),
});

export async function GET(request: Request): Promise<NextResponse> {
  const limited = await enforceRateLimit(request, 'maktabahPage');
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const parsed = schema.safeParse({
    slug: searchParams.get('slug') ?? '',
    v: searchParams.get('v') ?? 1,
    ed: searchParams.get('ed') ?? undefined,
    from: searchParams.get('from') ?? 1,
    to: searchParams.get('to') ?? 120,
  });

  if (!parsed.success) {
    return NextResponse.json({ error: 'Parameter rentang halaman tidak valid.' }, { status: 400 });
  }

  const pages = await getCachedPagesBatch(
    parsed.data.slug,
    parsed.data.v,
    parsed.data.from,
    parsed.data.to,
    parsed.data.ed,
  );

  return NextResponse.json(
    { pages },
    {
      status: 200,
      headers: { 'Cache-Control': 'private, max-age=120' },
    },
  );
}
