import { normalizeArabicSearch, stripArabicDiacritics } from '@/lib/arabic';
import { getEditionLabel, type EditionCode } from '@/lib/maktabah/editions';
import { parseBookInfoAr } from '@/lib/maktabah/info-parser';
import { toArabicIndicNumber } from '@/lib/maktabah/parser';
import type { ReaderPageData, ReaderTocItem } from '@/lib/maktabah/reader-service';

export interface KitabPdfBookMeta {
  titleAr: string;
  titleLatin: string;
  authorNameAr: string;
  authorNameLatin: string;
  categoryNameId: string;
  bookInfoAr: string | null;
  volumeNumber: number;
  editionCode: EditionCode;
  fromPage: number;
  toPage: number;
}

export interface KitabPdfRenderOptions {
  includeHarakat: boolean;
  showSourceMarkers: boolean;
  embeddedFontCss?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function splitParagraphs(text: string): string[] {
  return text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function buildKitabA4HeaderHtml(book: KitabPdfBookMeta): string {
  const title = escapeHtml(book.titleAr);
  const author = escapeHtml(book.authorNameAr);
  return `
    <div dir="rtl" style="width:100%;font-family:'Amiri','Noto Naskh Arabic','Scheherazade New','Geeza Pro',serif;font-size:9px;color:#685b47;padding:0 18mm;display:flex;justify-content:space-between;align-items:center;border-bottom:0.5pt solid #d8cbb1;padding-bottom:3px;box-sizing:border-box;">
      <span>﴿ ${title} ﴾</span>
      <span>${author}</span>
    </div>
  `.trim();
}

export function buildKitabA4FooterHtml(book: KitabPdfBookMeta): string {
  const edLabel = escapeHtml(getEditionLabel(book.editionCode));
  return `
    <div style="width:100%;font-family:'Plus Jakarta Sans','Amiri','Noto Naskh Arabic',sans-serif;font-size:8.5px;color:#685b47;padding:0 18mm;display:flex;justify-content:space-between;align-items:center;border-top:0.5pt solid #d8cbb1;padding-top:3px;box-sizing:border-box;">
      <span style="letter-spacing:0.08em;font-family:'Plus Jakarta Sans',sans-serif;font-size:7.5px;">NAHDLATUT TURATS · ${edLabel}</span>
      <span style="font-family:'Plus Jakarta Sans',sans-serif;font-size:8.5px;font-weight:600;color:#0f3d2f;"><span class="pageNumber"></span> / <span class="totalPages"></span></span>
    </div>
  `.trim();
}

/**
 * Generates an XSS-safe, A4 continuous-reflow HTML document designed for
 * Chromium HarfBuzz shaping so Arabic text is 100% vector, searchable, and copyable.
 */
export function buildKitabA4PdfHtml(
  book: KitabPdfBookMeta,
  toc: readonly ReaderTocItem[],
  pages: readonly ReaderPageData[],
  options: KitabPdfRenderOptions,
): string {
  const infoRows = parseBookInfoAr(book.bookInfoAr);

  // Deduplicate TOC entries cleanly
  const uniqueToc: ReaderTocItem[] = [];
  const seenToc = new Set<string>();
  for (const item of toc) {
    const key = `${normalizeArabicSearch(item.titleAr)}:${item.pageNumber}`;
    if (seenToc.has(key)) continue;
    seenToc.add(key);
    uniqueToc.push(item);
    if (uniqueToc.length >= 160) break;
  }

  const orderedPages = [...pages].sort((a, b) => a.pageNumber - b.pageNumber);
  const edLabel = escapeHtml(getEditionLabel(book.editionCode));

  // Continuous reflow stream: do NOT break-after per upstream page!
  const bodyChunks: string[] = [];
  for (const pg of orderedPages) {
    const marker = options.showSourceMarkers
      ? `<span class="src-ref" aria-hidden="true">ص ${toArabicIndicNumber(pg.pageNumber)}</span>`
      : '';

    const rawMatan = pg.matanAr
      ? options.includeHarakat
        ? pg.matanAr
        : stripArabicDiacritics(pg.matanAr)
      : null;

    if (rawMatan) {
      const matanParas = splitParagraphs(rawMatan)
        .map((p) => `<p class="matan-p">${escapeHtml(p)}</p>`)
        .join('');
      bodyChunks.push(`<div class="matan-block">${marker}${matanParas}</div>`);
    }

    const rawSyarah = options.includeHarakat ? pg.syarahAr : stripArabicDiacritics(pg.syarahAr);
    const syarahLines = splitParagraphs(rawSyarah);
    if (syarahLines.length > 0) {
      const rendered = syarahLines
        .map((line, idx) => {
          const inlineMarker = !rawMatan && idx === 0 ? marker : '';
          const isShortHeading =
            line.length <= 68 &&
            !line.endsWith('.') &&
            !line.endsWith('،') &&
            /^(باب|فصل|كتاب|مطلب|فرع|مسألة|تتمة|تنبيه|خاتمة|\d+\s*[-–ـ])/.test(line);
          if (isShortHeading) {
            return `<h3 class="sec-heading">${inlineMarker}${escapeHtml(line)}</h3>`;
          }
          return `<p class="body-p">${inlineMarker}${escapeHtml(line)}</p>`;
        })
        .join('');
      bodyChunks.push(rendered);
    }

    const rawFootnotes = pg.footnotesAr
      ? options.includeHarakat
        ? pg.footnotesAr
        : stripArabicDiacritics(pg.footnotesAr)
      : null;
    if (rawFootnotes) {
      const fnLines = splitParagraphs(rawFootnotes)
        .map((l) => `<p class="fn-p">${escapeHtml(l)}</p>`)
        .join('');
      bodyChunks.push(
        `<aside class="fn-box"><span class="fn-label">حاشية (${toArabicIndicNumber(pg.pageNumber)}):</span>${fnLines}</aside>`,
      );
    }
  }

  const infoHtml =
    infoRows.length > 0
      ? `
      <section class="page-break identity-sheet">
        <div class="ornamental-title">بِطَاقَةُ الْكِتَابِ</div>
        <dl class="info-list">
          ${infoRows
            .map(
              (row) => `
              <div class="info-row">
                <dt>${escapeHtml(row.labelAr)}</dt>
                <dd>${escapeHtml(row.value)}</dd>
              </div>`,
            )
            .join('')}
        </dl>
      </section>`
      : '';

  const tocHtml =
    uniqueToc.length > 0
      ? `
      <section class="page-break toc-sheet">
        <div class="ornamental-title">فِهْرِسُ الْمَوْضُوعَاتِ</div>
        <ul class="toc-list">
          ${uniqueToc
            .map(
              (item) => `
              <li class="toc-item" style="padding-right:${Math.max(0, item.level - 1) * 14}pt;">
                <span class="toc-title">${escapeHtml(item.titleAr)}</span>
                <span class="toc-dots"></span>
                <span class="toc-num">ص ${toArabicIndicNumber(item.pageNumber)}</span>
              </li>`,
            )
            .join('')}
        </ul>
      </section>`
      : '';

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(book.titleAr)}</title>
  <style>
    ${options.embeddedFontCss ?? ''}

    @page {
      size: A4;
      margin: 22mm 18mm 20mm 18mm;
    }
    @page :first {
      margin: 14mm;
    }

    * {
      box-sizing: border-box;
    }

    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #1a1611;
      font-family: 'Amiri', 'Noto Naskh Arabic', 'Scheherazade New', 'Traditional Arabic', 'Geeza Pro', serif;
      direction: rtl;
      -webkit-font-smoothing: antialiased;
    }

    .page-break {
      break-before: page;
      page-break-before: always;
    }

    /* 1. A4 Cover Page */
    .cover-page {
      min-height: 266mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: center;
      text-align: center;
      border: 4pt double #0f3d2f;
      outline: 1pt solid #c6a152;
      outline-offset: -8pt;
      padding: 26mm 20mm;
      background: #fffefb;
      break-after: page;
      page-break-after: always;
    }
    .bismillah {
      font-size: 16pt;
      color: #8c6b29;
      margin: 0;
    }
    .cover-cat {
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 9pt;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: #6d5c40;
      margin-bottom: 10pt;
    }
    .cover-title {
      font-size: 30pt;
      font-weight: 700;
      line-height: 1.55;
      color: #0b2f24;
      margin: 0;
    }
    .cover-latin {
      font-family: 'Plus Jakarta Sans', Georgia, serif;
      font-size: 12pt;
      color: #5c5140;
      margin-top: 8pt;
    }
    .cover-rule {
      width: 48mm;
      border: none;
      border-top: 1.5pt solid #b99344;
      margin: 16pt auto;
    }
    .cover-author {
      font-size: 18pt;
      font-weight: 700;
      color: #2f261b;
      margin: 0;
    }
    .cover-footer {
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 8.5pt;
      color: #6d5c40;
      line-height: 1.7;
    }
    .cover-brand {
      font-size: 11pt;
      font-weight: 700;
      letter-spacing: 0.16em;
      color: #0f3d2f;
    }

    /* 2. Ornamental Section Header */
    .ornamental-title {
      text-align: center;
      font-size: 18pt;
      font-weight: 700;
      color: #0b2f24;
      border-top: 1pt solid #b99344;
      border-bottom: 1pt solid #b99344;
      padding: 6pt 12pt;
      margin: 0 auto 14pt auto;
      width: 72%;
      break-after: avoid;
    }

    /* 3. Identity List */
    .info-list {
      margin: 0;
      padding: 0;
    }
    .info-row {
      border: 0.6pt solid #dfd5c0;
      border-radius: 3pt;
      padding: 6pt 10pt;
      margin-bottom: 7pt;
      break-inside: avoid;
    }
    .info-row dt {
      font-size: 10.5pt;
      font-weight: 700;
      color: #0f3d2f;
    }
    .info-row dd {
      margin: 2pt 0 0 0;
      font-size: 12pt;
      line-height: 1.8;
    }

    /* 4. Table of Contents */
    .toc-list {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .toc-item {
      display: flex;
      align-items: baseline;
      gap: 6pt;
      padding: 3.5pt 0;
      font-size: 12pt;
      line-height: 1.65;
      break-inside: avoid;
    }
    .toc-dots {
      flex: 1;
      border-bottom: 0.7pt dotted #bba985;
      min-width: 12pt;
    }
    .toc-num {
      font-size: 10.5pt;
      color: #5e503b;
      white-space: nowrap;
    }

    /* 5. Continuous A4 Flow Body */
    .content-flow {
      font-size: 13.5pt;
      line-height: 2.02;
      text-align: justify;
    }
    .src-ref {
      display: inline-block;
      margin-left: 5pt;
      padding: 0 4pt;
      font-size: 8.5pt;
      line-height: 1.45;
      color: #7c6842;
      border: 0.5pt solid #d8c8a6;
      border-radius: 2pt;
      background: #fcf8ee;
      vertical-align: middle;
    }
    .matan-block {
      background: #faf6eb;
      border-right: 2.5pt solid #b99344;
      padding: 6pt 10pt;
      margin: 10pt 0;
      font-weight: 700;
      color: #0d2b21;
      break-inside: avoid;
    }
    .matan-p {
      margin: 0 0 4pt 0;
    }
    .matan-p:last-child {
      margin-bottom: 0;
    }
    .sec-heading {
      font-size: 15pt;
      font-weight: 700;
      color: #0f3d2f;
      margin: 14pt 0 5pt 0;
      padding-bottom: 2pt;
      border-bottom: 0.6pt solid #dfd3ba;
      break-after: avoid;
      page-break-after: avoid;
    }
    .body-p {
      margin: 0 0 6pt 0;
      text-indent: 14pt;
      orphans: 3;
      widows: 3;
    }
    .fn-box {
      margin: 6pt 0 12pt 0;
      padding: 5pt 9pt;
      border-top: 0.7pt solid #c9bc9f;
      font-size: 10pt;
      line-height: 1.72;
      color: #4f4434;
      background: #fcfbf8;
      break-inside: avoid;
    }
    .fn-label {
      font-weight: 700;
      color: #0f3d2f;
      margin-left: 4pt;
    }
    .fn-p {
      margin: 0 0 2pt 0;
    }
    .fn-p:last-child {
      margin-bottom: 0;
    }

    /* 6. Colophon */
    .colophon {
      margin-top: 24pt;
      padding-top: 12pt;
      border-top: 1pt solid #c6a152;
      text-align: center;
      font-size: 10pt;
      color: #6d5c40;
      break-inside: avoid;
    }
  </style>
</head>
<body>
  <section class="cover-page">
    <p class="bismillah">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</p>
    <div>
      <p class="cover-cat">${escapeHtml(book.categoryNameId)}</p>
      <h1 class="cover-title">${escapeHtml(book.titleAr)}</h1>
      ${
        book.titleLatin && book.titleLatin !== book.titleAr
          ? `<p class="cover-latin">${escapeHtml(book.titleLatin)}</p>`
          : ''
      }
      <hr class="cover-rule" />
      <p class="cover-author">تأليف: ${escapeHtml(book.authorNameAr)}</p>
    </div>
    <div class="cover-footer">
      <div class="cover-brand">NAHDLATUT TURATS</div>
      <div>Edisi Digital A4 Siap Cetak · ${edLabel} · Jilid ${book.volumeNumber}</div>
      <div>Rentang Rujukan: Hlm. ${book.fromPage}–${book.toPage}</div>
    </div>
  </section>

  ${infoHtml}
  ${tocHtml}

  <main class="page-break content-flow">
    ${bodyChunks.join('\n')}
    <footer class="colophon">
      <p style="margin:0;font-weight:700;color:#0f3d2f;">تَمَّ بِحَمْدِ اللَّهِ وَتَوْفِيقِهِ</p>
      <p style="margin:4pt 0 0 0;font-family:'Plus Jakarta Sans',sans-serif;font-size:8.5pt;">
        Diterbitkan dalam format A4 vektor oleh <strong>Nahdlatut Turats</strong> · ${edLabel}
      </p>
    </footer>
  </main>
</body>
</html>`;
}
