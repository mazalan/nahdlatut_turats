import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prefetchBookPages } from '@/lib/maktabah/reader-service';
import { enforceRateLimit } from '@/lib/security/request-limit';

const prefetchSchema = z.object({
  slug: z.string().trim().min(1).max(160),
  page: z.coerce.number().int().min(1).max(50_000),
  volume: z.coerce.number().int().min(1).max(100).default(1),
});

export async function GET(request: Request): Promise<NextResponse> {
  const limited = await enforceRateLimit(request, 'maktabahPrefetch');
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const parsed = prefetchSchema.safeParse({
    slug: searchParams.get('slug') ?? '',
    page: searchParams.get('page') ?? 1,
    volume: searchParams.get('volume') ?? 1,
  });

  if (!parsed.success) {
    return NextResponse.json({ error: 'Parameter prefetch tidak valid.' }, { status: 400 });
  }

  const result = await prefetchBookPages(parsed.data.slug, parsed.data.page, parsed.data.volume);
  return NextResponse.json(result, {
    status: 200,
    headers: { 'Cache-Control': 'private, max-age=120' },
  });
}
