import type { DigitizationPageRow, DigitizationProjectSummary } from '@/lib/dal/digitization';
import { toArabicIndicNumber } from '@/lib/maktabah/parser';

export function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function formatApparatusFootnotesAr(page: DigitizationPageRow): string {
  const lines: string[] = [];
  if (page.footnotesAr?.trim()) {
    lines.push(page.footnotesAr.trim());
  }
  for (let i = 0; i < page.apparatusNotes.length; i += 1) {
    const note = page.apparatusNotes[i]!;
    const num = toArabicIndicNumber(i + 1);
    const citation = note.sourceCitation ? ` (${note.sourceCitation})` : '';
    const anchor = note.anchorText ? `«${note.anchorText}»: ` : '';
    lines.push(`(${num}) ${anchor}${note.noteAr}${citation}`);
  }
  return lines.join('\n');
}

export function buildTeiXmlEdition(
  project: DigitizationProjectSummary,
  pages: DigitizationPageRow[],
): string {
  const c = project.codicologyJson;
  const witnessXml =
    project.witnessesJson.length > 0
      ? `<listWit>\n${project.witnessesJson
          .map(
            (w) =>
              `          <witness xml:id="wit-${escapeXml(w.code)}">${escapeXml(w.label)}${w.repository ? ` (${escapeXml(w.repository)})` : ''}</witness>`,
          )
          .join('\n')}\n        </listWit>`
      : '';

  const bodyXml = pages
    .map((p) => {
      const text = (p.unifiedTextAr || p.syarahAr || '').trim();
      const paragraphs = text
        .split(/\n{2,}/)
        .map((para) => para.trim())
        .filter(Boolean)
        .map((para) => `          <p>${escapeXml(para)}</p>`)
        .join('\n');

      const appXml =
        p.apparatusNotes.length > 0
          ? `\n          <div type="apparatus">\n${p.apparatusNotes
              .map(
                (n) =>
                  `            <app type="${escapeXml(n.kind)}"><lem>${escapeXml(n.anchorText)}</lem><note>${escapeXml(n.noteAr)}${n.sourceCitation ? ` [${escapeXml(n.sourceCitation)}]` : ''}</note></app>`,
              )
              .join('\n')}\n          </div>`
          : '';

      const catchword = p.catchwordAr
        ? `\n          <fw type="catch">${escapeXml(p.catchwordAr)}</fw>`
        : '';

      return `        <div type="page" n="${p.pageNumber}">\n          <pb n="${p.pageNumber}"/>\n${paragraphs}${catchword}${appXml}\n        </div>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<TEI xmlns="http://www.tei-c.org/ns/1.0" xml:lang="ar">
  <teiHeader>
    <fileDesc>
      <titleStmt>
        <title xml:lang="ar">${escapeXml(project.titleAr)}</title>
        <title xml:lang="id">${escapeXml(project.titleLatin)}</title>
        <author xml:lang="ar">${escapeXml(project.authorNameAr)}</author>
        <author xml:lang="id">${escapeXml(project.authorNameLatin)}</author>
      </titleStmt>
      <publicationStmt>
        <publisher>Nahdlatut Turats — Studio Tahqiq &amp; Kodikologi</publisher>
        <date>${new Date().toISOString().slice(0, 10)}</date>
      </publicationStmt>
      <sourceDesc>
        <msDesc>
          <msIdentifier>
            <repository>${escapeXml(c.repository ?? 'Koleksi Nahdlatut Turats')}</repository>
            <idno>${escapeXml(c.siglum ?? project.id)}</idno>
          </msIdentifier>
          <physDesc>
            <objectDesc>
              <supportDesc>
                <support>${escapeXml(c.material ?? 'Kertas')}${c.watermark ? ` — Watermark: ${escapeXml(c.watermark)}` : ''}</support>
                <extent>${escapeXml(c.dimensionsCm ?? '-')} (Blok teks: ${escapeXml(c.textBlockCm ?? '-')}, ${escapeXml(c.linesPerPage ?? '-')} baris/hlm)</extent>
                <condition>${escapeXml(c.condition ?? 'Baik')}</condition>
              </supportDesc>
            </objectDesc>
            <handDesc>
              <handNote script="${escapeXml(project.scriptType)}">${escapeXml(c.scriptStyle ?? project.scriptType)} · Tinta: ${escapeXml(c.inkColors ?? '-')}</handNote>
            </handDesc>
          </physDesc>
          <history>
            <origin>
              <origDate>${escapeXml(c.colophonDate ?? '-')}</origDate>
              <origPlace>${escapeXml(c.colophonPlace ?? '-')}</origPlace>
            </origin>
          </history>
        </msDesc>
        ${witnessXml}
      </sourceDesc>
    </fileDesc>
  </teiHeader>
  <text>
    <body>
${bodyXml}
    </body>
  </text>
</TEI>
`;
}

export function buildMarkdownEdition(
  project: DigitizationProjectSummary,
  pages: DigitizationPageRow[],
): string {
  const c = project.codicologyJson;
  const header = [
    `# ${project.titleAr}`,
    `## ${project.titleLatin}`,
    '',
    `- **Muallif:** ${project.authorNameAr} (${project.authorNameLatin})`,
    `- **Aksara:** ${project.scriptType.toUpperCase()}`,
    c.siglum ? `- **Siglum / Kode:** ${c.siglum}` : '',
    c.repository ? `- **Koleksi / Pemilik:** ${c.repository}` : '',
    c.material ? `- **Bahan & Watermark:** ${c.material}${c.watermark ? ` (${c.watermark})` : ''}` : '',
    c.colophonScribe || c.colophonDate
      ? `- **Kolofon:** ${c.colophonScribe ?? '-'} · ${c.colophonDate ?? '-'} · ${c.colophonPlace ?? '-'}`
      : '',
    '',
    '---',
    '',
  ]
    .filter((l) => l !== '')
    .join('\n');

  const body = pages
    .map((p) => {
      const main = (p.unifiedTextAr || p.syarahAr || '').trim();
      const notes = formatApparatusFootnotesAr(p);
      return [
        `### ص ${toArabicIndicNumber(p.pageNumber)} (Halaman ${p.pageNumber})`,
        '',
        main || '_[Belum ada transkripsi]_',
        p.catchwordAr ? `\n> **التعقيبة (Catchword):** ${p.catchwordAr}` : '',
        notes ? `\n#### حاشية التحقيق\n${notes}` : '',
        '',
        '---',
        '',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');

  return `${header}\n${body}`;
}

export function buildPrintableHtmlEdition(
  project: DigitizationProjectSummary,
  pages: DigitizationPageRow[],
): string {
  const pagesHtml = pages
    .map((p) => {
      const main = escapeXml((p.unifiedTextAr || p.syarahAr || '').trim()).replace(/\n/g, '<br/>');
      const notes = escapeXml(formatApparatusFootnotesAr(p)).replace(/\n/g, '<br/>');
      return `<section class="sheet">
        <header class="tarwisah"><span>${toArabicIndicNumber(p.pageNumber)}</span><span>﴿ ${escapeXml(project.titleAr)} ﴾</span><span></span></header>
        <div class="body">${main || '<em>—</em>'}</div>
        ${p.catchwordAr ? `<div class="catchword">التعقيبة: ${escapeXml(p.catchwordAr)}</div>` : ''}
        ${notes ? `<footer class="footnotes">${notes}</footer>` : ''}
      </section>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>${escapeXml(project.titleLatin)} — Edisi Tahqiq Nahdlatut Turats</title>
  <style>
    body { font-family: "Amiri", "Traditional Arabic", serif; background: #f8f5ee; color: #1a1814; margin: 0; padding: 24px; }
    .cover { max-width: 720px; margin: 0 auto 32px; background: #fff; border: 4px double #b89242; padding: 36px; text-align: center; }
    .sheet { max-width: 720px; margin: 0 auto 24px; background: #fff; padding: 36px 44px; box-shadow: 0 4px 18px rgba(0,0,0,0.08); page-break-after: always; }
    .tarwisah { display: flex; justify-content: space-between; border-bottom: 1px solid #ccc; padding-bottom: 8px; margin-bottom: 18px; color: #555; font-size: 14px; }
    .body { font-size: 20px; line-height: 2.1; text-align: justify; }
    .catchword { margin-top: 16px; text-align: left; font-size: 14px; color: #666; }
    .footnotes { margin-top: 24px; padding-top: 12px; border-top: 1px solid #999; font-size: 14px; line-height: 1.75; color: #3a3730; }
    @media print { body { background: #fff; padding: 0; } .sheet { box-shadow: none; margin: 0; max-width: none; } }
  </style>
</head>
<body>
  <div class="cover">
    <p style="font-size:13px;color:#7a6332;letter-spacing:0.1em">إصدار محقق · نهضة التراث</p>
    <h1 style="font-size:32px;margin:8px 0">${escapeXml(project.titleAr)}</h1>
    <p style="font-size:18px;margin:6px 0">${escapeXml(project.authorNameAr)}</p>
    <p style="font-size:13px;color:#555;direction:ltr">${escapeXml(project.titleLatin)} — ${escapeXml(project.authorNameLatin)}</p>
  </div>
  ${pagesHtml}
</body>
</html>`;
}
