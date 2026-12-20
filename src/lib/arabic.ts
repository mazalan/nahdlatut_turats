// Strips Arabic harakat/tashkil, superscript alef, Quranic annotation marks, and tatweel.
const ARABIC_DIACRITICS_REGEX = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

export function stripArabicDiacritics(input: string): string {
  return input.replace(ARABIC_DIACRITICS_REGEX, '');
}

export function normalizeArabicSearch(input: string): string {
  return stripArabicDiacritics(input)
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

export function hasSameConsonants(sourceText: string, candidateText: string): boolean {
  const cleanA = stripArabicDiacritics(sourceText).replace(/\s+/g, '');
  const cleanB = stripArabicDiacritics(candidateText).replace(/\s+/g, '');
  return cleanA === cleanB;
}

export function inferCenturyFromYear(
  deathYear: number | null | undefined,
  birthYear?: number | null | undefined,
): number | null {
  const ref = deathYear ?? birthYear ?? null;
  if (ref === null || !Number.isFinite(ref) || ref <= 0) return null;
  return Math.ceil(ref / 100);
}

export function getLatinIndexLetter(fullName: string): string {
  const stripped = fullName
    .replace(/^(KH\.|K\.H\.|Syekh|Syaikh|Tuan Guru|Habib|Nyai|Ust\.|Dr\.|Prof\.|H\.|Hj\.)\s+/gi, '')
    .trim();
  const first = stripped.charAt(0).toUpperCase();
  return /^[A-Z]$/.test(first) ? first : '#';
}

export function getArabicIndexLetter(arabicName: string | null | undefined): string | null {
  if (!arabicName) return null;
  const cleaned = normalizeArabicSearch(arabicName).replace(/^ال/u, '').trim();
  const first = cleaned.charAt(0);
  if (!first) return null;
  return /[\u0621-\u064A]/.test(first) ? first : null;
}
