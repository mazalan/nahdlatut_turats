import { NextResponse } from 'next/server';
import { desc, ilike, or } from 'drizzle-orm';
import { db } from '@/db';
import { mediaAssets } from '@/db/schema';
import { getAdminContextOrNull } from '@/lib/dal/rbac';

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
  const ctx = await getAdminContextOrNull();
  if (!ctx) {
    return NextResponse.json({ ok: false, items: [] }, { status: 401 });
  }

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
        q
          ? or(ilike(mediaAssets.fileName, `%${q}%`), ilike(mediaAssets.altText, `%${q}%`))
          : undefined,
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
