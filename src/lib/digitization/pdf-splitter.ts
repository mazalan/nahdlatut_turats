'use client';

export interface RenderedScanPage {
  pageNumber: number;
  blob: Blob;
  mimeType: 'image/webp' | 'image/jpeg';
  width: number;
  height: number;
}

const MAX_RENDER_WIDTH = 1600;
const WEBP_QUALITY = 0.85;

function canvasToBlob(
  canvas: HTMLCanvasElement,
): Promise<{ blob: Blob; mimeType: 'image/webp' | 'image/jpeg' }> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (webpBlob) => {
        if (webpBlob && webpBlob.size > 0) {
          resolve({ blob: webpBlob, mimeType: 'image/webp' });
          return;
        }
        canvas.toBlob(
          (jpegBlob) => {
            if (jpegBlob && jpegBlob.size > 0) {
              resolve({ blob: jpegBlob, mimeType: 'image/jpeg' });
            } else {
              reject(new Error('Gagal mengekspor halaman scan dari canvas.'));
            }
          },
          'image/jpeg',
          0.86,
        );
      },
      'image/webp',
      WEBP_QUALITY,
    );
  });
}

/**
 * Splits a multi-page PDF directly inside the admin browser using `pdfjs-dist`
 * and encodes each page as optimized WebP (<=1600px wide), keeping the Easypanel VPS
 * completely free of heavy server-side PDF rendering RAM usage.
 */
export async function splitPdfToWebpPages(
  file: File,
  startPageNumber: number,
  onProgress?: (current: number, total: number) => void,
): Promise<RenderedScanPage[]> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const results: RenderedScanPage[] = [];

  try {
    const total = pdf.numPages;
    for (let i = 1; i <= total; i++) {
      onProgress?.(i, total);
      const pdfPage = await pdf.getPage(i);
      const baseViewport = pdfPage.getViewport({ scale: 1 });
      const scale = Math.min(2.2, Math.max(1, MAX_RENDER_WIDTH / Math.max(1, baseViewport.width)));
      const viewport = pdfPage.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        pdfPage.cleanup();
        throw new Error('Canvas 2D context tidak tersedia di browser.');
      }

      // White background prevents transparent PDF scans turning black when saved to WebP/JPEG
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await pdfPage.render({
        canvas,
        canvasContext: ctx,
        viewport,
      }).promise;

      const { blob, mimeType } = await canvasToBlob(canvas);
      results.push({
        pageNumber: startPageNumber + i - 1,
        blob,
        mimeType,
        width: canvas.width,
        height: canvas.height,
      });

      pdfPage.cleanup();
      canvas.width = 0;
      canvas.height = 0;
    }
  } finally {
    await loadingTask.destroy();
  }

  return results;
}

/**
 * Compresses an uploaded scan image (JPG/PNG/WebP) to <=1600px wide WebP directly in browser.
 */
export async function compressScanImageFile(
  file: File,
  pageNumber: number,
): Promise<RenderedScanPage> {
  const bitmap = await createImageBitmap(file);
  try {
    const ratio = bitmap.width > MAX_RENDER_WIDTH ? MAX_RENDER_WIDTH / bitmap.width : 1;
    const width = Math.max(1, Math.round(bitmap.width * ratio));
    const height = Math.max(1, Math.round(bitmap.height * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context tidak tersedia.');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);

    const { blob, mimeType } = await canvasToBlob(canvas);
    canvas.width = 0;
    canvas.height = 0;

    return { pageNumber, blob, mimeType, width, height };
  } finally {
    bitmap.close();
  }
}
