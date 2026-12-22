import { describe, expect, it } from 'vitest';
import {
  getAvailableEditions,
  getEditionLabel,
  getEditionShortLabel,
  isEditionCode,
  resolveEditionForBook,
} from '@/lib/maktabah/editions';
import {
  createAnnotationSchema,
  createBookmarkSchema,
  federatedSearchSchema,
  toggleLibrarySchema,
} from '@/lib/validators/maktabah-library';

describe('Maktabah multi-edition labels (cet1/cet2/cet3)', () => {
  it('never leaks upstream provider brand names in public labels', () => {
    for (const code of ['cet1', 'cet2', 'cet3'] as const) {
      const label = `${getEditionLabel(code)} ${getEditionShortLabel(code)}`.toLowerCase();
      expect(label).not.toContain('shamela');
      expect(label).not.toContain('turath');
      expect(label).not.toContain('ketabonline');
    }
  });

  it('lists available editions in order and resolves safely', () => {
    const book = {
      shamelaBookId: 10,
      turathBookId: 20,
      ketabOnlineBookId: 30,
      defaultEdition: 'cet2',
    };
    const editions = getAvailableEditions(book);
    expect(editions.map((e) => e.code)).toEqual(['cet1', 'cet2', 'cet3']);
    expect(resolveEditionForBook(book, 'cet3')).toBe('cet3');
    expect(resolveEditionForBook(book, 'invalid')).toBe('cet2');
    expect(isEditionCode('cet1')).toBe(true);
    expect(isEditionCode('cet9')).toBe(false);
  });

  it('validates library, bookmark, annotation, and federated search payloads', () => {
    expect(toggleLibrarySchema.safeParse({ bookId: 'b1', action: 'download', value: true }).success).toBe(true);
    expect(
      createBookmarkSchema.safeParse({
        bookId: 'b1',
        editionCode: 'cet2',
        volumeNumber: 1,
        pageNumber: 12,
      }).success,
    ).toBe(true);
    expect(
      createAnnotationSchema.safeParse({
        bookId: 'b1',
        editionCode: 'cet1',
        pageNumber: 5,
        selectedTextAr: 'الحمد لله رب العالمين',
        highlightColor: 'green',
        noteText: 'Pembukaan kitab',
      }).success,
    ).toBe(true);
    expect(federatedSearchSchema.safeParse({ q: 'أ', scope: 'all' }).success).toBe(false);
    expect(federatedSearchSchema.safeParse({ q: 'الصلاة', scope: 'fikih' }).success).toBe(true);
  });
});
