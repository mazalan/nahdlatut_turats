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
 * Separates a classical commentary page into optional Matan box and Syarah body.
 * Recognizes explicit markers like `[متن] ... [/متن]` or leading parenthetical matan
 * blocks commonly found in Syafi'i / Pesantren editions.
 */
export function parseMatanAndSyarah(rawBody: string): ParsedKitabPage {
  const trimmed = rawBody.trim();
  if (!trimmed) {
    return { matanAr: null, syarahAr: '' };
  }

  const tagMatch = trimmed.match(/\[متن\]([\s\S]*?)\[\/متن\]/);
  if (tagMatch && tagMatch[1]) {
    const matan = tagMatch[1].trim();
    const syarah = trimmed.replace(tagMatch[0], '').trim();
    return { matanAr: matan || null, syarahAr: syarah };
  }

  // Detect leading matan enclosed in «...» or { ... } when longer than 18 chars.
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
