export interface ParsedKitabPage {
  matanAr: string | null;
  syarahAr: string;
}

const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'] as const;

export function toArabicIndicNumber(value: number): string {
  return String(Math.max(0, Math.floor(value)))
    .split('')
    .map((digit) => ARABIC_INDIC_DIGITS[Number(digit)] ?? digit)
    .join('');
}

/**
 * Cleans upstream HTML markers (e.g. Turath `<span data-type="title" id=toc-1>...</span>`)
 * into pure safe plain text with clear heading spacing (zero raw HTML rendered).
 */
export function cleanUpstreamKitabText(rawText: string): string {
  return rawText
    .replace(
      /[•·]?\s*<span[^>]*data-type=["']?title["']?[^>]*>([\s\S]*?)<\/span>/gi,
      '\n\n﴿ $1 ﴾\n\n',
    )
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&laquo;/gi, '«')
    .replace(/&raquo;/gi, '»')
    .replace(/&quot;/gi, '"')
    .replace(/&amp;/gi, '&')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Separates a classical commentary page into optional Matan box and Syarah body.
 * Recognizes explicit markers like `[متن] ... [/متن]` or leading guillemet/brace blocks.
 */
export function parseMatanAndSyarah(rawBody: string): ParsedKitabPage {
  const trimmed = cleanUpstreamKitabText(rawBody);
  if (!trimmed) {
    return { matanAr: null, syarahAr: '' };
  }

  const tagMatch = trimmed.match(/\[متن\]([\s\S]*?)\[\/متن\]/);
  if (tagMatch && tagMatch[1]) {
    const matan = tagMatch[1].trim();
    const syarah = trimmed.replace(tagMatch[0], '').trim();
    return { matanAr: matan || null, syarahAr: syarah };
  }

  const braceMatch = trimmed.match(/^([«{][\s\S]{18,450}?[»}])\s+([\s\S]+)$/);
  if (braceMatch && braceMatch[1] && braceMatch[2]) {
    return {
      matanAr: braceMatch[1].trim(),
      syarahAr: braceMatch[2].trim(),
    };
  }

  return { matanAr: null, syarahAr: trimmed };
}

export function buildAcademicCitation(input: {
  authorNameLatin: string;
  titleLatin: string;
  volumeNumber: number;
  pageNumber: number;
  editionInfo?: string | null;
}): string {
  const edition = input.editionInfo ? ` (${input.editionInfo})` : '';
  return `${input.authorNameLatin}, ${input.titleLatin}${edition}, Juz ${input.volumeNumber}, hlm. ${input.pageNumber}. Maktabah Nahdlatut Turats.`;
}
