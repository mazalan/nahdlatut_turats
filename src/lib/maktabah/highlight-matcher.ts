import type { HighlightColor } from '@/lib/validators/maktabah-library';

export type StabiloVisualColor = HighlightColor | 'search';

export interface StabiloSpan {
  text: string;
  highlightColor?: StabiloVisualColor;
  noteText?: string;
}

export interface StabiloTarget {
  selectedTextAr: string;
  highlightColor: StabiloVisualColor;
  noteText?: string;
}

const ARABIC_DIACRITICS_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/;

function buildDiacriticFreeMap(raw: string): {
  stripped: string;
  toRawStart: number[];
  toRawEnd: number[];
} {
  let stripped = '';
  const toRawStart: number[] = [];
  const toRawEnd: number[] = [];

  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i] ?? '';
    if (ARABIC_DIACRITICS_RE.test(ch)) {
      if (toRawEnd.length > 0) {
        toRawEnd[toRawEnd.length - 1] = i + 1;
      }
      continue;
    }
    toRawStart.push(i);
    toRawEnd.push(i + 1);
    stripped += ch;
  }

  return { stripped, toRawStart, toRawEnd };
}

function findAllMatchRanges(text: string, needle: string): [number, number][] {
  const cleanNeedle = needle.trim();
  if (!cleanNeedle || !text) return [];

  const ranges: [number, number][] = [];
  let from = 0;
  while (from < text.length && ranges.length < 16) {
    const idx = text.indexOf(cleanNeedle, from);
    if (idx === -1) break;
    ranges.push([idx, idx + cleanNeedle.length]);
    from = idx + cleanNeedle.length;
  }
  if (ranges.length > 0) return ranges;

  // Fallback: diacritic-insensitive matching (survives Berharakat ↔ Gundul toggle).
  const textMap = buildDiacriticFreeMap(text);
  const needleMap = buildDiacriticFreeMap(cleanNeedle);
  if (!needleMap.stripped) return [];

  let sFrom = 0;
  while (sFrom < textMap.stripped.length && ranges.length < 16) {
    const sIdx = textMap.stripped.indexOf(needleMap.stripped, sFrom);
    if (sIdx === -1) break;
    const startRaw = textMap.toRawStart[sIdx];
    const endRaw = textMap.toRawEnd[sIdx + needleMap.stripped.length - 1];
    if (startRaw !== undefined && endRaw !== undefined && endRaw > startRaw) {
      ranges.push([startRaw, endRaw]);
    }
    sFrom = sIdx + needleMap.stripped.length;
  }
  return ranges;
}

/**
 * Splits plain text into non-overlapping highlighted and unhighlighted spans
 * without ever using HTML string injection (XSS-safe React rendering).
 */
export function splitTextWithStabilo(
  text: string,
  targets: readonly StabiloTarget[],
): StabiloSpan[] {
  if (!text || targets.length === 0) {
    return [{ text }];
  }

  const hits: { start: number; end: number; color: StabiloVisualColor; noteText?: string }[] = [];

  for (const t of targets) {
    const ranges = findAllMatchRanges(text, t.selectedTextAr);
    for (const [start, end] of ranges) {
      if (end <= start) continue;
      const overlaps = hits.some((h) => start < h.end && end > h.start);
      if (!overlaps) {
        hits.push({ start, end, color: t.highlightColor, noteText: t.noteText });
      }
    }
  }

  if (hits.length === 0) {
    return [{ text }];
  }

  hits.sort((a, b) => a.start - b.start);

  const out: StabiloSpan[] = [];
  let cursor = 0;

  for (const h of hits) {
    if (h.start > cursor) {
      out.push({ text: text.slice(cursor, h.start) });
    }
    out.push({
      text: text.slice(h.start, h.end),
      highlightColor: h.color,
      noteText: h.noteText,
    });
    cursor = h.end;
  }

  if (cursor < text.length) {
    out.push({ text: text.slice(cursor) });
  }

  return out;
}
