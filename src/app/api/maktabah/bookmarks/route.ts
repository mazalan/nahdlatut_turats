import { NextResponse } from 'next/server';
import {
  addUserBookmark,
  deleteUserBookmark,
  getUserBookReaderState,
} from '@/lib/dal/maktabah-library';
import { getSessionOrNull } from '@/lib/dal/auth';
import { enforceRateLimit } from '@/lib/security/request-limit';
import { createBookmarkSchema, deleteBookmarkSchema } from '@/lib/validators/maktabah-library';

export async function GET(request: Request): Promise<NextResponse> {
  const session = await getSessionOrNull();
  if (!session) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const bookId = searchParams.get('bookId')?.trim();
  if (!bookId) {
    return NextResponse.json({ error: 'Parameter bookId wajib.' }, { status: 400 });
  }

  const state = await getUserBookReaderState(session.userId, bookId);
  return NextResponse.json({ items: state.bookmarks }, { status: 200 });
}

export async function POST(request: Request): Promise<NextResponse> {
  const limited = await enforceRateLimit(request, 'maktabahPage');
  if (limited) return limited;

  const session = await getSessionOrNull();
  if (!session) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
  }

  const rawBody: unknown = await request.json().catch(() => null);
  const parsed = createBookmarkSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Data bookmark tidak valid.' }, { status: 400 });
  }

  const item = await addUserBookmark(session.userId, parsed.data);
  return NextResponse.json({ ok: true, item }, { status: 201 });
}

export async function DELETE(request: Request): Promise<NextResponse> {
  const session = await getSessionOrNull();
  if (!session) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
  }

  const rawBody: unknown = await request.json().catch(() => null);
  const parsed = deleteBookmarkSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: 'ID bookmark tidak valid.' }, { status: 400 });
  }

  const ok = await deleteUserBookmark(session.userId, parsed.data.id);
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}
