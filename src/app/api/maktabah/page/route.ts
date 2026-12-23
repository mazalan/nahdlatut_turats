import { after, NextResponse } from 'next/server';
import { z } from 'zod';
import { isDbPoolBusy } from '@/db';
import { isBookHydrating } from '@/lib/maktabah/auto-hydrate';
import { EDITION_CODES } from '@/lib/maktabah/editions';
import { fetchAndCacheBookPage, prefetchBookPages } from '@/lib/maktabah/reader-service';
import { enforceRateLimit } from '@/lib/security/request-limit';

const pageQuerySchema = z.object({
  slug: z.string().trim().min(1).max(160),
  p: z.coerce.number().int().min(1).max(50_000),
  v: z.coerce.number().int().min(1).max(100).default(1),
  ed: z.enum(EDITION_CODES).optional(),
});

export async function GET(request: Request): Promise<NextResponse> {
  const limited = await enforceRateLimit(request, 'maktabahPage');
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const parsed = pageQuerySchema.safeParse({
    slug: searchParams.get('slug') ?? '',
    p: searchParams.get('p') ?? 1,
    v: searchParams.get('v') ?? 1,
    ed: searchParams.get('ed') ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json({ error: 'Parameter halaman tidak valid.' }, { status: 400 });
  }

  const page = await fetchAndCacheBookPage(
    parsed.data.slug,
    parsed.data.p,
    parsed.data.v,
    parsed.data.ed,
  );
  if (!page) {
    return NextResponse.json({ error: 'Halaman belum tersedia.' }, { status: 404 });
  }

  // Avoid piling duplicate background prefetch queries when full-book auto-hydration
  // is already running OR when real user traffic is using the DB pool.
  after(async () => {
    if (isDbPoolBusy() || isBookHydrating(parsed.data.slug, parsed.data.ed, parsed.data.v)) {
      return;
    }
    await prefetchBookPages(parsed.data.slug, parsed.data.p, parsed.data.v, parsed.data.ed);
  });

  return NextResponse.json(
    { page },
    {
      status: 200,
      headers: { 'Cache-Control': 'private, max-age=300' },
    },
  );
}
