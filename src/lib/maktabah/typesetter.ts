import { normalizeArabicSearch, stripArabicDiacritics } from '@/lib/arabic';

export type KitabInlineSegment =
  | { type: 'text'; content: string }
  | { type: 'quran'; content: string }
  | { type: 'mamzuj'; content: string }
  | { type: 'footnote_ref'; content: string }
  | { type: 'hadith_quote'; content: string };

export type KitabBlock =
  | { type: 'basmalah'; text: string }
  | { type: 'chapter_divider_page'; title: string; subtitle?: string }
  | { type: 'chapter_title'; title: string }
  | { type: 'section_title'; title: string }
  | { type: 'quran_verse'; text: string; reference?: string }
  | { type: 'paragraph'; segments: KitabInlineSegment[] };

export interface TypesetterTocHint {
  titleAr: string;
  level: number;
}

const ARABIC_DIACRITIC_RE = /[\u064B-\u065F\u0670]/g;
const ARABIC_LETTER_RE = /[\u0621-\u064A]/g;
const FOOTNOTE_REF_INNER_RE = /^[٠-٩0-9]+$/;
const ORPHAN_BULLET_RE = /^[•·▪▫◦*\-–—ـ]+$/;
const QURAN_INTRO_CONTEXT_RE = /(قال الله|قوله تعالى|تعالى|عز وجل|سبحانه|سورة|الآية)\s*[:：]?\s*$/;

const CHAPTER_PREFIX_RE = /^(كتاب|مقدمة|المقدمة|خاتمة|الخاتمة|مدخل|تمهيد)(?:\s|$|[:：])/;
const SECTION_PREFIX_RE =
  /^(فصل|باب|مسألة|فرع|تنبيه|تتمة|فائدة|مطلب|ضابط|قاعدة|أركان|شروط|سنن|فروض|أنواع|أقسام|نواقض|آداب|حكم|صفة)(?:\s|$|[:：])/;

const NON_MAMZUJ_EXACT_OR_PREFIX: readonly RegExp[] = [
  /^ت\s*[٠-٩0-9]/,
  /^(ص|ج|هـ|م|ق)\s*[٠-٩0-9]/,
  /^[٠-٩0-9]+\s*(هـ|م)/,
  /^(رواه|أخرجه|متفق عليه|سورة|آية|الآية|انظر|راجع|أي|ويعرف|يعرف بـ|إلخ|انتهى|اهـ|كذا)(?:\s|$|[:：])/,
  /^(رحمه الله|رحمهم الله|رضي الله|صلى الله عليه وسلم|عليه السلام|عليهم السلام|سبحانه وتعالى|تعالى|عز وجل|جل جلاله)$/,
  /^فتح |^كسر |^ضم |^سكون |^تشديد |^بتشديد |^بكسر |^بفتح |^بضم /,
];

function stripLeadingHeadingBullets(raw: string): string {
  return raw.replace(/^[•·▪▫◦*\-–—\s]+/, '').trim();
}

function isBasmalahLine(line: string): boolean {
  const normalized = normalizeArabicSearch(line.replace(/[.،؛:]/g, '').trim());
  return normalized === 'بسم الله الرحمن الرحيم';
}

function isMamzujMatanPhrase(inner: string): boolean {
  const trimmed = inner.trim();
  if (trimmed.length < 2) return false;
  if (FOOTNOTE_REF_INNER_RE.test(trimmed)) return false;

  const letterMatches = trimmed.match(ARABIC_LETTER_RE);
  if (!letterMatches || letterMatches.length < 2) return false;

  const normalized = normalizeArabicSearch(trimmed);
  for (const pattern of NON_MAMZUJ_EXACT_OR_PREFIX) {
    if (pattern.test(normalized) || pattern.test(trimmed)) return false;
  }

  return true;
}

/**
 * Single-pass linear-time inline tokenizer separating Qur'an verses (`﴿...﴾`),
 * footnote markers (`(١)`), classic *mamzuj* commentary matan (`(...)`),
 * and quoted prophetic/classical dicta (`«...»`). Safe plain-text AST (zero raw HTML).
 */
export function tokenizeKitabInline(line: string): KitabInlineSegment[] {
  const tokenRe = /(﴿[^﴾]{1,600}﴾|«[^»]{2,400}»|\([٠-٩0-9]+\)|\([^()]{2,320}\))/g;
  const segments: KitabInlineSegment[] = [];
  let cursor = 0;

  for (const match of line.matchAll(tokenRe)) {
    const token = match[0];
    const start = match.index ?? 0;

    if (start > cursor) {
      segments.push({ type: 'text', content: line.slice(cursor, start) });
    }

    if (token.startsWith('﴿') && token.endsWith('﴾')) {
      segments.push({ type: 'quran', content: token });
    } else if (token.startsWith('«') && token.endsWith('»')) {
      segments.push({ type: 'hadith_quote', content: token });
    } else if (token.startsWith('(') && token.endsWith(')')) {
      const inner = token.slice(1, -1).trim();
      if (FOOTNOTE_REF_INNER_RE.test(inner)) {
        segments.push({ type: 'footnote_ref', content: token });
      } else if (isMamzujMatanPhrase(inner)) {
        segments.push({ type: 'mamzuj', content: token });
      } else {
        segments.push({ type: 'text', content: token });
      }
    } else {
      segments.push({ type: 'text', content: token });
    }

    cursor = start + token.length;
  }

  if (cursor < line.length) {
    segments.push({ type: 'text', content: line.slice(cursor) });
  }

  return segments.length > 0 ? segments : [{ type: 'text', content: line }];
}

/**
 * Classifies a kitab page body into structured typographic blocks for printed-book rendering:
 * Basmalah, Chapter Divider Page, Zukhruf Chapter Title, Section Title, Qur'an Verse,
 * and rich inline-tokenized Syarah paragraphs (auto-bolding *mamzuj* matan).
 */
export function parseKitabPageBlocks(
  rawText: string,
  tocEntriesForPage: readonly TypesetterTocHint[] = [],
): KitabBlock[] {
  const lines = rawText
    .split(/\r?\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !ORPHAN_BULLET_RE.test(l));

  if (lines.length === 0) return [];

  const tocLookup = new Map<string, number>();
  for (const entry of tocEntriesForPage) {
    const cleaned = stripLeadingHeadingBullets(entry.titleAr);
    const norm = normalizeArabicSearch(cleaned);
    if (norm) {
      const prev = tocLookup.get(norm);
      if (prev === undefined || entry.level < prev) {
        tocLookup.set(norm, entry.level);
      }
    }
  }

  const blocks: KitabBlock[] = [];
  let prevLine = '';

  for (const line of lines) {
    if (isBasmalahLine(line)) {
      blocks.push({ type: 'basmalah', text: line });
      prevLine = line;
      continue;
    }

    // Standalone `﴿ ... ﴾` optionally followed by Qur'an surah reference `[البقرة: ١٨٦].`
    const ornamentMatch = line.match(/^﴿([\s\S]+?)﴾(?:\s*(\[[^\]]+\])\.?)?$/);
    if (ornamentMatch && ornamentMatch[1]) {
      const innerRaw = stripLeadingHeadingBullets(ornamentMatch[1]);
      const reference = ornamentMatch[2]?.trim();
      const normInner = normalizeArabicSearch(innerRaw);
      const matchedLevel = tocLookup.get(normInner);
      const diacriticCount = (innerRaw.match(ARABIC_DIACRITIC_RE) ?? []).length;

      if (matchedLevel !== undefined && !reference) {
        blocks.push({
          type: matchedLevel <= 1 ? 'chapter_title' : 'section_title',
          title: innerRaw,
        });
      } else if (reference || QURAN_INTRO_CONTEXT_RE.test(prevLine)) {
        blocks.push({
          type: 'quran_verse',
          text: `﴿${innerRaw}﴾`,
          reference,
        });
      } else if (CHAPTER_PREFIX_RE.test(normInner)) {
        blocks.push({ type: 'chapter_title', title: innerRaw });
      } else if (SECTION_PREFIX_RE.test(normInner)) {
        blocks.push({ type: 'section_title', title: innerRaw });
      } else if (diacriticCount >= 5) {
        blocks.push({ type: 'quran_verse', text: `﴿${innerRaw}﴾` });
      } else if (innerRaw.length <= 90 && !/[.؟!]$/.test(innerRaw)) {
        blocks.push({ type: 'section_title', title: innerRaw });
      } else {
        blocks.push({ type: 'quran_verse', text: `﴿${innerRaw}﴾` });
      }

      prevLine = line;
      continue;
    }

    // Standalone plain heading matching TOC entry on this page (e.g. from local digitization)
    const strippedLine = stripLeadingHeadingBullets(line);
    const normLine = normalizeArabicSearch(strippedLine);
    const plainTocLevel = tocLookup.get(normLine);
    if (plainTocLevel !== undefined && strippedLine.length <= 120) {
      blocks.push({
        type: plainTocLevel <= 1 ? 'chapter_title' : 'section_title',
        title: strippedLine,
      });
      prevLine = line;
      continue;
    }

    // Clean stray leading bullet directly attached to prose/heading text
    const proseLine = line.replace(/^[•·]\s+/, '');
    blocks.push({
      type: 'paragraph',
      segments: tokenizeKitabInline(proseLine),
    });
    prevLine = proseLine;
  }

  // Upgrade title-only pages (like Turath 37648 p.2) into full centered Chapter Divider Pages
  const contentBlocks = blocks.filter((b) => b.type !== 'basmalah');
  const firstContent = contentBlocks[0];
  if (
    contentBlocks.length === 1 &&
    firstContent &&
    (firstContent.type === 'chapter_title' || firstContent.type === 'section_title')
  ) {
    const basmalah = blocks.find((b) => b.type === 'basmalah');
    return [
      {
        type: 'chapter_divider_page',
        title: firstContent.title,
        subtitle: basmalah?.text,
      },
    ];
  }

  return blocks;
}

/**
 * Formats a clean plain-text version of a kitab page suitable for 1-click clipboard copying,
 * respecting the active Harakat toggle and appending the academic citation footer.
 */
export function buildCleanPageCopyText(input: {
  matanAr: string | null;
  syarahAr: string;
  footnotesAr: string | null;
  citationText: string;
  showHarakat: boolean;
  tocEntriesForPage?: readonly TypesetterTocHint[];
}): string {
  const applyHarakat = (s: string): string => (input.showHarakat ? s : stripArabicDiacritics(s));
  const parts: string[] = [];

  if (input.matanAr?.trim()) {
    parts.push(applyHarakat(input.matanAr.trim()));
  }

  const blocks = parseKitabPageBlocks(applyHarakat(input.syarahAr), input.tocEntriesForPage ?? []);
  for (const block of blocks) {
    if (block.type === 'basmalah') {
      parts.push(block.text);
    } else if (block.type === 'chapter_divider_page') {
      if (block.subtitle) parts.push(block.subtitle);
      parts.push(block.title);
    } else if (block.type === 'chapter_title' || block.type === 'section_title') {
      parts.push(block.title);
    } else if (block.type === 'quran_verse') {
      parts.push(block.reference ? `${block.text} ${block.reference}` : block.text);
    } else {
      parts.push(block.segments.map((seg) => seg.content).join(''));
    }
  }

  if (input.footnotesAr?.trim()) {
    parts.push('———\n' + applyHarakat(input.footnotesAr.trim()));
  }

  parts.push(`[Sumber: ${input.citationText}]`);
  return parts.join('\n\n').trim();
}
