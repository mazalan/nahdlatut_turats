import type { HighlightColor } from '@/lib/validators/maktabah-library';

export interface StabiloSpan {
  text: string;
  highlightColor?: HighlightColor;
  noteText?: string;
}

export interface StabiloTarget {
  selectedTextAr: string;
  highlightColor: HighlightColor;
  noteText?: string;
}

const ARABIC_DIACRITICS_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/;

function buildDiacriticFreeMap(raw: string): { stripped: string; toRawStart: number[]; toRawEnd: number[] } {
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

function findMatchRange(text: string, needle: string): [number, number] | null {
  const cleanNeedle = needle.trim();
  if (!cleanNeedle || !text) return null;

  const exactIdx = text.indexOf(cleanNeedle);
  if (exactIdx !== -1) {
    return [exactIdx, exactIdx + cleanNeedle.length];
  }

  // Fallback: match ignoring Arabic diacritics/tatweel so highlights survive harakat toggle.
  const textMap = buildDiacriticFreeMap(text);
  const needleMap = buildDiacriticFreeMap(cleanNeedle);
  if (!needleMap.stripped) return null;

  const strippedIdx = textMap.stripped.indexOf(needleMap.stripped);
  if (strippedIdx === -1) return null;

  const startRaw = textMap.toRawStart[strippedIdx];
  const endRaw = textMap.toRawEnd[strippedIdx + needleMap.stripped.length - 1];
  if (startRaw === undefined || endRaw === undefined) return null;

  return [startRaw, endRaw];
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

  const hits: { start: number; end: number; color: HighlightColor; noteText?: string }[] = [];

  for (const t of targets) {
    const range = findMatchRange(text, t.selectedTextAr);
    if (!range) continue;
    const [start, end] = range;
    if (end <= start) continue;
    const overlaps = hits.some((h) => start < h.end && end > h.start);
    if (!overlaps) {
      hits.push({ start, end, color: t.highlightColor, noteText: t.noteText });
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
