import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, NextResponse } from 'next/server';
import { z } from 'zod';
import { scheduleBackgroundBookHydration } from '@/lib/maktabah/auto-hydrate';
import { EDITION_CODES, resolveEditionForBook } from '@/lib/maktabah/editions';
import {
  buildKitabA4FooterHtml,
  buildKitabA4HeaderHtml,
  buildKitabA4PdfHtml,
} from '@/lib/maktabah/pdf-a4-template';
import { renderHtmlToA4PdfBuffer } from '@/lib/maktabah/pdf-browser';
import { getEmbeddedPdfFontCss } from '@/lib/maktabah/pdf-fonts';
import {
  fetchAndCacheBookPage,
  getBookWithReaderPage,
  type ReaderPageData,
} from '@/lib/maktabah/reader-service';
import { enforceRateLimit } from '@/lib/security/request-limit';

export const maxDuration = 120;

const PDF_CACHE_DIR = join(process.cwd(), '.cache', 'pdf');
const PDF_CACHE_TTL_MS = 1000 * 60 * 60 * 24; // 24h cache
const MAX_CONCURRENT_RENDERS = 2;

const globalForPdf = globalThis as unknown as {
  ntActivePdfRenders?: number;
};

const exportPdfSchema = z.object({
  slug: z.string().trim().min(1).max(160),
  volumeNumber: z.coerce.number().int().min(1).max(200).default(1),
  editionCode: z.enum(EDITION_CODES).optional(),
  fromPage: z.coerce.number().int().min(1).max(50_000).default(1),
  toPage: z.coerce.number().int().min(1).max(50_000).default(20),
  includeHarakat: z.boolean().default(true),
  showSourceMarkers: z.boolean().default(false),
});

function sanitizeFilename(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/-+/g, '-').slice(0, 80) || 'kitab';
}

function getCacheFilePath(key: string): string {
  const hash = createHash('sha256').update(key).digest('hex').slice(0, 24);
  return join(PDF_CACHE_DIR, `${hash}.pdf`);
}

export async function POST(request: Request): Promise<NextResponse> {
  const limited = await enforceRateLimit(request, 'maktabahPage');
  if (limited) return limited;

  const rawBody: unknown = await request.json().catch(() => null);
  const parsed = exportPdfSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Parameter ekspor PDF tidak valid.' }, { status: 400 });
  }

  const { slug, volumeNumber, includeHarakat, showSourceMarkers } = parsed.data;
  const payload = await getBookWithReaderPage(slug, 1, volumeNumber, parsed.data.editionCode);
  if (!payload) {
    return NextResponse.json({ error: 'Kitab tidak ditemukan.' }, { status: 404 });
  }

  const editionCode = resolveEditionForBook(payload.book, parsed.data.editionCode);
  const safeFrom = Math.max(1, Math.min(parsed.data.fromPage, Math.max(1, payload.book.totalPages)));
  const safeTo = Math.max(
    safeFrom,
    Math.min(parsed.data.toPage, safeFrom + 119, Math.max(safeFrom, payload.book.totalPages)),
  );
  const filename = `${sanitizeFilename(payload.book.slug)}-a4-j${volumeNumber}-p${safeFrom}-${safeTo}.pdf`;

  // Fast-path: serve cached PDF in <50ms if already rendered within 24h!
  const cacheKey = `${payload.book.id}:${editionCode}:v${volumeNumber}:p${safeFrom}-${safeTo}:h${includeHarakat ? 1 : 0}:m${showSourceMarkers ? 1 : 0}`;
  const cacheFile = getCacheFilePath(cacheKey);
  if (existsSync(cacheFile)) {
    const stat = statSync(cacheFile);
    if (Date.now() - stat.mtimeMs < PDF_CACHE_TTL_MS && stat.size > 1000) {
      const cachedBuf = readFileSync(cacheFile);
      return new NextResponse(new Uint8Array(cachedBuf), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Content-Length': String(cachedBuf.length),
          'X-PDF-Cache': 'HIT',
          'Cache-Control': 'private, max-age=3600',
        },
      });
    }
  }

  const activeNow = globalForPdf.ntActivePdfRenders ?? 0;
  if (activeNow >= MAX_CONCURRENT_RENDERS) {
    return NextResponse.json(
      { error: 'Server sedang merender PDF lain. Silakan coba lagi dalam beberapa detik.' },
      { status: 429 },
    );
  }

  // Trigger silent full-book completion in background after responding.
  after(async () => {
    await scheduleBackgroundBookHydration(slug, editionCode, volumeNumber);
  });

  // Collect all pages in range from DB cache first (fetching missing pages politely in batches of 4).
  const pageMap = new Map<number, ReaderPageData>();
  for (const p of payload.allPages) pageMap.set(p.pageNumber, p);

  const missing: number[] = [];
  for (let p = safeFrom; p <= safeTo; p += 1) {
    if (!pageMap.has(p)) missing.push(p);
  }

  for (let i = 0; i < missing.length; i += 4) {
    const chunk = missing.slice(i, i + 4);
    const results = await Promise.all(
      chunk.map((p) => fetchAndCacheBookPage(slug, p, volumeNumber, editionCode)),
    );
    for (const item of results) {
      if (item) pageMap.set(item.pageNumber, item);
    }
  }

  const selectedPages = Array.from(pageMap.values())
    .filter((p) => p.pageNumber >= safeFrom && p.pageNumber <= safeTo)
    .sort((a, b) => a.pageNumber - b.pageNumber);

  if (selectedPages.length === 0) {
    return NextResponse.json(
      { error: 'Isi halaman pada rentang tersebut belum tersedia.' },
      { status: 404 },
    );
  }

  const meta = {
    titleAr: payload.book.titleAr,
    titleLatin: payload.book.titleLatin,
    authorNameAr: payload.book.authorNameAr,
    authorNameLatin: payload.book.authorNameLatin,
    categoryNameId: payload.book.categoryNameId,
    bookInfoAr: payload.book.bookInfoAr,
    volumeNumber,
    editionCode,
    fromPage: safeFrom,
    toPage: safeTo,
  };

  globalForPdf.ntActivePdfRenders = activeNow + 1;
  try {
    const html = buildKitabA4PdfHtml(meta, payload.toc, selectedPages, {
      includeHarakat,
      showSourceMarkers,
      embeddedFontCss: getEmbeddedPdfFontCss(),
    });
    const pdfBuffer = await renderHtmlToA4PdfBuffer({
      html,
      headerTemplate: buildKitabA4HeaderHtml(meta),
      footerTemplate: buildKitabA4FooterHtml(meta),
    });

    try {
      if (!existsSync(PDF_CACHE_DIR)) mkdirSync(PDF_CACHE_DIR, { recursive: true });
      writeFileSync(cacheFile, pdfBuffer);
    } catch {
      // Non-fatal if disk cache is read-only.
    }

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': String(pdfBuffer.length),
        'X-PDF-Cache': 'MISS',
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    if (message === 'CHROME_NOT_FOUND') {
      return NextResponse.json(
        {
          error:
            'Engine Chromium tidak ditemukan di server. Set CHROME_EXECUTABLE_PATH atau install chromium di VPS Easypanel.',
        },
        { status: 503 },
      );
    }
    console.error('[export-pdf] render failed:', err);
    return NextResponse.json(
      { error: 'Gagal menyusun file PDF A4. Silakan perkecil rentang halaman dan coba lagi.' },
      { status: 500 },
    );
  } finally {
    globalForPdf.ntActivePdfRenders = Math.max(0, (globalForPdf.ntActivePdfRenders ?? 1) - 1);
  }
}
