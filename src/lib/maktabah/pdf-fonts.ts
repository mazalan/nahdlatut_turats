import 'server-only';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

interface LocalFontFaceSpec {
  family: string;
  file: string;
  weight: string;
  style?: 'normal' | 'italic';
}

const PDF_FONT_SPECS: readonly LocalFontFaceSpec[] = [
  { family: 'Amiri', file: 'Amiri-Regular.ttf', weight: '400', style: 'normal' },
  { family: 'Amiri', file: 'Amiri-Bold.ttf', weight: '700', style: 'normal' },
  { family: 'Noto Naskh Arabic', file: 'NotoNaskhArabic.ttf', weight: '400 700', style: 'normal' },
  { family: 'Plus Jakarta Sans', file: 'PlusJakartaSans.ttf', weight: '200 800', style: 'normal' },
];

const globalForPdfFonts = globalThis as unknown as {
  ntEmbeddedPdfFontCss?: string;
};

/**
 * Loads bundled local TTF fonts from `public/fonts/` once per process and returns
 * inline `@font-face` data URIs so Chromium PDF generation works 100% offline
 * with zero Google Fonts CDN requests and full vector Arabic text shaping.
 */
export function getEmbeddedPdfFontCss(): string {
  if (globalForPdfFonts.ntEmbeddedPdfFontCss !== undefined) {
    return globalForPdfFonts.ntEmbeddedPdfFontCss;
  }

  const fontsDir = join(process.cwd(), 'public', 'fonts');
  const rules: string[] = [];

  for (const spec of PDF_FONT_SPECS) {
    const filePath = join(fontsDir, spec.file);
    if (!existsSync(filePath)) continue;

    try {
      const base64 = readFileSync(filePath).toString('base64');
      rules.push(
        `@font-face { font-family: '${spec.family}'; src: url('data:font/ttf;base64,${base64}') format('truetype'); font-weight: ${spec.weight}; font-style: ${spec.style ?? 'normal'}; font-display: block; }`,
      );
    } catch {
      // Skip unreadable font file and fall back cleanly to installed system fonts.
    }
  }

  const css = rules.join('\n');
  globalForPdfFonts.ntEmbeddedPdfFontCss = css;
  return css;
}
