import { NextResponse } from 'next/server';
import { and, desc, eq, ilike, or } from 'drizzle-orm';
import { containsPattern } from '@/lib/sql-like';
import { db } from '@/db';
import { mediaAssets } from '@/db/schema';
import {
  hasMenuPermission,
  requireAdminContext,
  type AuthenticatedAdminContext,
} from '@/lib/dal/rbac';
import { authErrorResponse } from '@/lib/security/route-auth';

export const runtime = 'nodejs';

const BUILTIN_MEDIA = [
  {
    id: 'builtin-hero',
    url: '/images/hero-manuscript.jpg',
    fileName: 'hero-manuscript.jpg',
    altText: 'Manuskrip klasik Nusantara berbingkai emas',
    sizeBytes: 245_000,
    originalBytes: 245_000,
    width: 1600,
    height: 900,
    storageDriver: 'builtin',
  },
  {
    id: 'builtin-kitab',
    url: '/images/card-kitab.jpg',
    fileName: 'card-kitab.jpg',
    altText: 'Lembar kitab klasik bercatatan tepi',
    sizeBytes: 198_000,
    originalBytes: 198_000,
    width: 1200,
    height: 800,
    storageDriver: 'builtin',
  },
  {
    id: 'builtin-ulama-1',
    url: '/images/portrait-ulama-1.jpg',
    fileName: 'portrait-ulama-1.jpg',
    altText: 'Potret ulama Nusantara',
    sizeBytes: 120_000,
    originalBytes: 120_000,
    width: 800,
    height: 800,
    storageDriver: 'builtin',
  },
  {
    id: 'builtin-ulama-2',
    url: '/images/portrait-ulama-2.jpg',
    fileName: 'portrait-ulama-2.jpg',
    altText: 'Potret ulama Nusantara 2',
    sizeBytes: 118_000,
    originalBytes: 118_000,
    width: 800,
    height: 800,
    storageDriver: 'builtin',
  },
  {
    id: 'builtin-ulama-3',
    url: '/images/portrait-ulama-3.jpg',
    fileName: 'portrait-ulama-3.jpg',
    altText: 'Potret ulama Nusantara 3',
    sizeBytes: 115_000,
    originalBytes: 115_000,
    width: 800,
    height: 800,
    storageDriver: 'builtin',
  },
];

export async function GET(request: Request): Promise<NextResponse> {
  let ctx: AuthenticatedAdminContext;
  try {
    ctx = await requireAdminContext();
  } catch (err: unknown) {
    const denied = authErrorResponse(err);
    if (denied) return denied;
    throw err;
  }
  // Media managers see the whole library; other staff roles only their own uploads.
  const canViewAllMedia = await hasMenuPermission(ctx, 'media', 'view');

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get('q') ?? '').trim();

  try {
    const rows = await db
      .select({
        id: mediaAssets.id,
        url: mediaAssets.url,
        fileName: mediaAssets.fileName,
        altText: mediaAssets.altText,
        sizeBytes: mediaAssets.sizeBytes,
        originalBytes: mediaAssets.originalBytes,
        width: mediaAssets.width,
        height: mediaAssets.height,
        storageDriver: mediaAssets.storageDriver,
      })
      .from(mediaAssets)
      .where(
        and(
          q
            ? or(ilike(mediaAssets.fileName, containsPattern(q)), ilike(mediaAssets.altText, containsPattern(q)))
            : undefined,
          canViewAllMedia ? undefined : eq(mediaAssets.uploadedBy, ctx.userId),
        ),
      )
      .orderBy(desc(mediaAssets.createdAt))
      .limit(48);

    const combined =
      rows.length > 0
        ? rows
        : BUILTIN_MEDIA.filter(
            (b) =>
              !q ||
              b.fileName.toLowerCase().includes(q.toLowerCase()) ||
              b.altText.toLowerCase().includes(q.toLowerCase()),
          );

    return NextResponse.json({ ok: true, items: combined });
  } catch {
    return NextResponse.json({ ok: true, items: BUILTIN_MEDIA });
  }
}
