import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryMaktabahBooks } from '@/lib/maktabah/reader-service';

const booksQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(24),
  rumpun: z.string().trim().max(40).optional(),
  categoryId: z.string().trim().max(40).optional(),
  q: z.string().trim().max(160).optional(),
});

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const parsed = booksQuerySchema.safeParse({
    page: searchParams.get('page') ?? 1,
    limit: searchParams.get('limit') ?? 24,
    rumpun: searchParams.get('rumpun') ?? undefined,
    categoryId: searchParams.get('categoryId') ?? undefined,
    q: searchParams.get('q') ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Parameter filter katalog kitab tidak valid.' },
      { status: 400 },
    );
  }

  const result = await queryMaktabahBooks({
    page: parsed.data.page,
    limit: parsed.data.limit,
    rumpunId: parsed.data.rumpun,
    categoryId: parsed.data.categoryId,
    q: parsed.data.q,
  });

  return NextResponse.json(
    {
      source: result.source,
      items: result.items,
      total: result.total,
      totalAll: result.totalAll,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
      categoryCounts: result.categoryCounts,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      },
    },
  );
}
