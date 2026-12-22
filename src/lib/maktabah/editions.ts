/**
 * Canonical multi-edition identifiers for Maktabah books.
 * Internally mapped to distinct upstream reference editions for takhrij & comparison,
 * while public UI ALWAYS displays neutral edition labels ("Cetakan 1/2/3") without
 * exposing upstream provider names.
 */
export const EDITION_CODES = ['cet1', 'cet2', 'cet3'] as const;
export type EditionCode = (typeof EDITION_CODES)[number];

export interface EditionOption {
  code: EditionCode;
  shortLabel: string;
  label: string;
  labelAr: string;
}

export const EDITION_LABELS: Readonly<Record<EditionCode, { shortLabel: string; label: string; labelAr: string }>> = {
  cet1: { shortLabel: 'Cet. 1', label: 'Cetakan 1', labelAr: 'الطبعة ١' },
  cet2: { shortLabel: 'Cet. 2', label: 'Cetakan 2', labelAr: 'الطبعة ٢' },
  cet3: { shortLabel: 'Cet. 3', label: 'Cetakan 3', labelAr: 'الطبعة ٣' },
};

export function isEditionCode(value: string | null | undefined): value is EditionCode {
  return value === 'cet1' || value === 'cet2' || value === 'cet3';
}

export function getAvailableEditions(book: {
  shamelaBookId: number | null;
  turathBookId: number | null;
  ketabOnlineBookId?: number | null;
}): EditionOption[] {
  const editions: EditionOption[] = [];
  if (book.shamelaBookId) {
    editions.push({ code: 'cet1', ...EDITION_LABELS.cet1 });
  }
  if (book.turathBookId) {
    editions.push({ code: 'cet2', ...EDITION_LABELS.cet2 });
  }
  if (book.ketabOnlineBookId) {
    editions.push({ code: 'cet3', ...EDITION_LABELS.cet3 });
  }
  if (editions.length === 0) {
    editions.push({ code: 'cet1', ...EDITION_LABELS.cet1 });
  }
  return editions;
}

export function resolveEditionForBook(
  book: {
    shamelaBookId: number | null;
    turathBookId: number | null;
    ketabOnlineBookId?: number | null;
    defaultEdition?: string | null;
  },
  requested?: string | null,
): EditionCode {
  const available = getAvailableEditions(book);
  if (isEditionCode(requested) && available.some((e) => e.code === requested)) {
    return requested;
  }
  if (isEditionCode(book.defaultEdition) && available.some((e) => e.code === book.defaultEdition)) {
    return book.defaultEdition;
  }
  return available[0]?.code ?? 'cet2';
}

export function getEditionLabel(code: EditionCode): string {
  return EDITION_LABELS[code].label;
}

export function getEditionShortLabel(code: EditionCode): string {
  return EDITION_LABELS[code].shortLabel;
}
