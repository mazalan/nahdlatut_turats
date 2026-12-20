import { describe, expect, it } from 'vitest';
import { deduplicateDiscoveredBooks } from '@/lib/maktabah/discovery';

describe('Maktabah Federated Discovery Deduplication', () => {
  const resolveCategory = () => ({ nameId: 'Fikih Syafi’i', coverTheme: 'emerald' as const });

  it('prefers local books and merges matching upstream Shamela/Turath IDs', () => {
    const out = deduplicateDiscoveredBooks(
      [
        {
          slug: 'kasyifatus-saja',
          shamelaBookId: 12001,
          turathBookId: null,
          titleAr: 'كاشفة السجا',
          titleLatin: 'Kasyifatus Saja',
          authorNameAr: 'محمد نووي البنتني',
          authorNameLatin: 'Syaikh Nawawi al-Bantani',
          categoryNameId: 'Fikih Syafi’i',
          coverTheme: 'emerald',
          totalPages: 6,
        },
      ],
      [
        {
          provider: 'turath',
          shamelaBookId: null,
          turathBookId: 9901,
          shamelaCategoryId: 16,
          titleAr: 'كَاشِفَةُ السَّجَا',
          authorNameAr: 'محمد نووي البنتني',
          totalPages: 240,
        },
        {
          provider: 'shamela',
          shamelaBookId: 55555,
          turathBookId: null,
          shamelaCategoryId: 16,
          titleAr: 'فتح القريب المجيب',
          authorNameAr: 'ابن قاسم الغزي',
          totalPages: 368,
        },
      ],
      resolveCategory,
    );

    expect(out).toHaveLength(2);
    expect(out[0]?.source).toBe('local');
    expect(out[0]?.turathBookId).toBe(9901);
    expect(out[0]?.totalPages).toBe(240);
    expect(out[1]?.source).toBe('archive');
    expect(out[1]?.shamelaBookId).toBe(55555);
  });
});
