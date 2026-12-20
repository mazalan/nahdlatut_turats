export type BookInfoFieldKey =
  | 'title'
  | 'author'
  | 'editor'
  | 'publisher'
  | 'edition'
  | 'volumes'
  | 'pages'
  | 'source'
  | 'prepared_by'
  | 'note'
  | 'other';

export interface ParsedBookInfoEntry {
  key: BookInfoFieldKey;
  labelAr: string;
  labelId: string;
  value: string;
  /** Extracted safe http(s) URL when the entry contains a standalone reference link. */
  url: string | null;
}

const KNOWN_FIELD_DEFS: readonly {
  prefixes: readonly string[];
  key: BookInfoFieldKey;
  labelAr: string;
  labelId: string;
}[] = [
  { prefixes: ['الكتاب'], key: 'title', labelAr: 'الكتاب', labelId: 'Judul Kitab' },
  { prefixes: ['المؤلف', 'تأليف'], key: 'author', labelAr: 'المؤلف', labelId: 'Pengarang' },
  {
    prefixes: ['بعناية', 'المحقق', 'تحقيق', 'علق عليه', 'ضبطه وعلق عليه', 'قدم له وحققه'],
    key: 'editor',
    labelAr: 'تحقيق / عناية',
    labelId: 'Pentahqiq / Editor',
  },
  { prefixes: ['الناشر', 'دار النشر'], key: 'publisher', labelAr: 'الناشر', labelId: 'Penerbit' },
  { prefixes: ['الطبعة'], key: 'edition', labelAr: 'الطبعة', labelId: 'Cetakan' },
  { prefixes: ['عدد الأجزاء', 'الأجزاء'], key: 'volumes', labelAr: 'عدد الأجزاء', labelId: 'Jumlah Jilid' },
  { prefixes: ['عدد الصفحات', 'الصفحات'], key: 'pages', labelAr: 'عدد الصفحات', labelId: 'Jumlah Halaman' },
  { prefixes: ['مصدر الكتاب', 'المصدر'], key: 'source', labelAr: 'مصدر الكتاب', labelId: 'Sumber Digital' },
  {
    prefixes: ['أعده للشاملة', 'أعده للمكتبة'],
    key: 'prepared_by',
    labelAr: 'إعداد رقمي',
    labelId: 'Kontributor Digitalisasi',
  },
];

const ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/g;
const LATIN_CHAR_RE = /[A-Za-z]/g;
const SAFE_HTTP_URL_RE = /^https?:\/\/[^\s<>'"]+$/i;

function extractSafeUrl(text: string): { cleaned: string; url: string | null } {
  const lines = text.split('\n');
  let foundUrl: string | null = null;
  const kept: string[] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (!foundUrl && SAFE_HTTP_URL_RE.test(line)) {
      try {
        const parsed = new URL(line);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          foundUrl = parsed.toString();
          continue;
        }
      } catch {
        // Keep line as plain text when URL parsing fails.
      }
    }
    if (line) kept.push(line);
  }

  return { cleaned: kept.join('\n').trim(), url: foundUrl };
}

/**
 * Checks whether a string is predominantly written in Arabic script.
 */
export function isArabicDominant(text: string): boolean {
  const arCount = (text.match(ARABIC_CHAR_RE) ?? []).length;
  const latinCount = (text.match(LATIN_CHAR_RE) ?? []).length;
  return arCount > 0 && arCount >= latinCount;
}

/**
 * Determines whether `titleLatin` adds distinct Latin transliteration info compared
 * to `titleAr`. Prevents duplicating identical Arabic titles on cards, covers, and info sheets.
 */
export function hasDistinctLatinTitle(titleAr: string, titleLatin: string): boolean {
  const ar = titleAr.trim();
  const lat = titleLatin.trim();
  if (!lat) return false;
  if (lat.toLowerCase() === ar.toLowerCase()) return false;
  if (isArabicDominant(lat)) return false;
  return true;
}

/**
 * Extracts a concise single-line publisher/edition label from raw Arabic `meta.info`.
 */
export function extractShortEdition(bookInfoAr: string | null | undefined): string | null {
  if (!bookInfoAr) return null;
  const line = bookInfoAr
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l.startsWith('الناشر:') || l.startsWith('الطبعة:'));
  return line ? line.slice(0, 140) : null;
}

/**
 * Parses classical Arabic bibliography text (`meta.info` from Turath/Shamela)
 * into clean structured rows without risking raw HTML injection.
 */
export function parseBookInfoAr(bookInfoAr: string | null | undefined): ParsedBookInfoEntry[] {
  if (!bookInfoAr || !bookInfoAr.trim()) return [];

  const rawLines = bookInfoAr
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const entries: ParsedBookInfoEntry[] = [];

  for (const line of rawLines) {
    // Bracketed bibliographic notes (e.g. `[ترقيم الكتاب موافق للمطبوع]`)
    if (/^\[[\s\S]+\]$/.test(line)) {
      entries.push({
        key: 'note',
        labelAr: 'ملاحظة',
        labelId: 'Catatan Penomoran',
        value: line.slice(1, -1).trim(),
        url: null,
      });
      continue;
    }

    const colonIdx = line.indexOf(':');
    if (colonIdx > 0 && colonIdx <= 28 && !SAFE_HTTP_URL_RE.test(line)) {
      const rawLabel = line.slice(0, colonIdx).trim();
      const rawValue = line.slice(colonIdx + 1).trim();
      const matchedDef = KNOWN_FIELD_DEFS.find((def) =>
        def.prefixes.some((p) => rawLabel === p || rawLabel.startsWith(p)),
      );

      if (matchedDef && rawValue) {
        const { cleaned, url } = extractSafeUrl(rawValue);
        entries.push({
          key: matchedDef.key,
          labelAr: matchedDef.labelAr,
          labelId: matchedDef.labelId,
          value: cleaned || rawValue,
          url,
        });
        continue;
      }

      if (isArabicDominant(rawLabel) && rawValue) {
        entries.push({
          key: 'other',
          labelAr: rawLabel,
          labelId: 'Keterangan',
          value: rawValue,
          url: null,
        });
        continue;
      }
    }

    // Standalone URL continuation attached to the previous row when available
    if (SAFE_HTTP_URL_RE.test(line) && entries.length > 0) {
      const prev = entries[entries.length - 1];
      if (prev && !prev.url) {
        try {
          const parsed = new URL(line);
          if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            prev.url = parsed.toString();
            continue;
          }
        } catch {
          // Fall through to plain line handling.
        }
      }
    }

    if (entries.length > 0) {
      const prev = entries[entries.length - 1];
      if (prev && prev.key !== 'note') {
        prev.value = `${prev.value}\n${line}`;
        continue;
      }
    }

    entries.push({
      key: 'other',
      labelAr: 'بيانات',
      labelId: 'Informasi Tambahan',
      value: line,
      url: null,
    });
  }

  return entries;
}
