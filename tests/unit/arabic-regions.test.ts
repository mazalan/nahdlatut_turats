import { describe, expect, it } from 'vitest';
import {
  getArabicIndexLetter,
  getLatinIndexLetter,
  hasSameConsonants,
  inferCenturyFromYear,
  normalizeArabicSearch,
  stripArabicDiacritics,
} from '@/lib/arabic';
import {
  regionQuerySchema,
  sanadRelationSchema,
  ulamaSaveSchema,
  ulamaWorkSaveSchema,
} from '@/lib/validators/ulama';

describe('Arabic Normalization & Indexing Helpers', () => {
  it('strips harakat cleanly without altering consonants', () => {
    const vocalized = 'كِتَابُ كَاشِفَةِ السَّجَا';
    const plain = stripArabicDiacritics(vocalized);
    expect(plain).toBe('كتاب كاشفة السجا');
    expect(hasSameConsonants(vocalized, plain)).toBe(true);
    expect(hasSameConsonants(vocalized, 'كتاب كاشفة السجي')).toBe(false);
  });

  it('normalizes alif, ya, ta marbuthah variants for fuzzy search', () => {
    expect(normalizeArabicSearch('أَحْمَدُ إِلَى الْمَدِينَةِ')).toBe('احمد الي المدينه');
  });

  it('derives Latin & Arabic index letters and century accurately', () => {
    expect(getLatinIndexLetter('KH. Hasyim Asy’ari')).toBe('H');
    expect(getLatinIndexLetter('Syaikh Nawawi al-Bantani')).toBe('N');
    expect(getArabicIndexLetter('النووي البنتني')).toBe('ن');
    expect(inferCenturyFromYear(1897)).toBe(19);
    expect(inferCenturyFromYear(1947)).toBe(20);
    expect(inferCenturyFromYear(null, 1813)).toBe(19);
  });
});

describe('Local Regions & Ulama Validators', () => {
  it('enforces parentId for child region levels', () => {
    expect(regionQuerySchema.safeParse({ level: 'provinces' }).success).toBe(true);
    expect(regionQuerySchema.safeParse({ level: 'regencies' }).success).toBe(false);
    expect(regionQuerySchema.safeParse({ level: 'regencies', parentId: '35' }).success).toBe(true);
  });

  it('validates ulama profile, work, and prevents self-sanad loop', () => {
    expect(
      ulamaSaveSchema.safeParse({
        fullName: 'Syaikh Nawawi al-Bantani',
        slug: 'syaikh-nawawi-al-bantani',
        deathYear: 1897,
        primaryFields: ['Fikih', 'Tafsir'],
      }).success,
    ).toBe(true);

    expect(
      ulamaWorkSaveSchema.safeParse({
        ulamaId: 'ulama-1',
        titleLatin: 'Kasyifatus Saja',
        field: 'Fikih',
        workType: 'kitab_cetak',
      }).success,
    ).toBe(true);

    expect(
      sanadRelationSchema.safeParse({
        teacherUlamaId: 'u1',
        studentUlamaId: 'u1',
        sanadField: 'Hadis',
      }).success,
    ).toBe(false);
  });
});
