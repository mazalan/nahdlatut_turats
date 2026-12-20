import { readFile } from 'node:fs/promises';
import { NextResponse } from 'next/server';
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
    return new NextResponse('Not found', { status: 404 });
  }
}
