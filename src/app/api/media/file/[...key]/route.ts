import { readFile } from 'node:fs/promises';
import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { mediaAssets } from '@/db/schema';
import { resolveSafeLocalUploadPath } from '@/lib/media/image-pipeline';

export const runtime = 'nodejs';

interface RouteContext {
  params: Promise<{ key: string[] }>;
}

function mimeForExt(filePath: string): string {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  return 'application/octet-stream';
}

export async function GET(_request: Request, context: RouteContext): Promise<NextResponse> {
  const { key } = await context.params;
  const resolved = resolveSafeLocalUploadPath(key);
  if (!resolved || !/\.(webp|png|jpe?g)$/i.test(resolved)) {
    return new NextResponse('Not found', { status: 404 });
  }

  try {
    const fileBuf = await readFile(resolved);
    return new NextResponse(fileBuf, {
      status: 200,
      headers: {
        'Content-Type': mimeForExt(resolved),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': 'inline',
      },
    });
  } catch {
    // If file was migrated from local disk to Cloudflare R2, redirect seamlessly so no article link breaks!
    try {
      const objectKey = key.join('/');
      const [asset] = await db
        .select({ url: mediaAssets.url, storageDriver: mediaAssets.storageDriver })
        .from(mediaAssets)
        .where(eq(mediaAssets.r2Key, objectKey))
        .limit(1);

      if (asset && asset.storageDriver === 'r2' && asset.url.startsWith('https://')) {
        return NextResponse.redirect(asset.url, { status: 308 });
      }
    } catch {
      // Fall through to 404
    }

    return new NextResponse('Not found', { status: 404 });
  }
}
