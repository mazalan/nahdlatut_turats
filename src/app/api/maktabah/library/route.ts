import { NextResponse } from 'next/server';
import {
  getUserBookReaderState,
  getUserLibraryBooks,
  upsertUserLibraryState,
} from '@/lib/dal/maktabah-library';
import { getSessionOrNull } from '@/lib/dal/auth';
import { enforceRateLimit } from '@/lib/security/request-limit';
import { toggleLibrarySchema } from '@/lib/validators/maktabah-library';

export async function GET(request: Request): Promise<NextResponse> {
  const session = await getSessionOrNull();
  if (!session) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const bookId = searchParams.get('bookId')?.trim();

  if (bookId) {
    const state = await getUserBookReaderState(session.userId, bookId);
    return NextResponse.json(state, { status: 200 });
  }

  const items = await getUserLibraryBooks(session.userId);
  return NextResponse.json({ items }, { status: 200 });
}

export async function POST(request: Request): Promise<NextResponse> {
  const limited = await enforceRateLimit(request, 'maktabahPage');
  if (limited) return limited;

  const session = await getSessionOrNull();
  if (!session) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
  }

  const rawBody: unknown = await request.json().catch(() => null);
  const parsed = toggleLibrarySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Payload rak kitab tidak valid.' }, { status: 400 });
  }

  const updated = await upsertUserLibraryState(session.userId, parsed.data);
  return NextResponse.json({ ok: true, state: updated }, { status: 200 });
}
