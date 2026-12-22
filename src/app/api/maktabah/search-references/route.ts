import { NextResponse } from 'next/server';
import { searchFederatedReferences } from '@/lib/maktabah/federated-search';
import { enforceRateLimit } from '@/lib/security/request-limit';
import { federatedSearchSchema } from '@/lib/validators/maktabah-library';

export async function GET(request: Request): Promise<NextResponse> {
  const limited = await enforceRateLimit(request, 'maktabahPage');
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const parsed = federatedSearchSchema.safeParse({
    q: searchParams.get('q') ?? '',
    scope: searchParams.get('scope') ?? 'all',
    limit: searchParams.get('limit') ?? 12,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Masukkan kata kunci referensi minimal 2 karakter.' },
      { status: 400 },
    );
  }

  const results = await searchFederatedReferences(
    parsed.data.q,
    parsed.data.scope,
    parsed.data.limit,
  );

  return NextResponse.json(results, {
    status: 200,
    headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' },
  });
}
