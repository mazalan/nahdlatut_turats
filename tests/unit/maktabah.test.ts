import { describe, expect, it } from 'vitest';
import { stripArabicDiacritics } from '@/lib/arabic';
import { MAKTABAH_CATEGORIES, SAMPLE_MAKTABAH_BOOKS } from '@/lib/maktabah/categories';
import {
  buildAcademicCitation,
  cleanUpstreamKitabText,
  parseMatanAndSyarah,
  toArabicIndicNumber,
} from '@/lib/maktabah/parser';

describe('Maktabah Parser & Helpers', () => {
  it('formats Arabic-Indic numerals accurately', () => {
    expect(toArabicIndicNumber(1)).toBe('١');
    expect(toArabicIndicNumber(42)).toBe('٤٢');
    expect(toArabicIndicNumber(1205)).toBe('١٢٠٥');
  });

  it('splits explicit [متن]...[/متن] blocks from syarah body', () => {
    const raw = '[متن] أركان الإسلام خمسة [/متن] أي أجزاء ماهية الإسلام التي يقوم بها بنيانه.';
    const parsed = parseMatanAndSyarah(raw);
    expect(parsed.matanAr).toBe('أركان الإسلام خمسة');
    expect(parsed.syarahAr).toBe('أي أجزاء ماهية الإسلام التي يقوم بها بنيانه.');
  });

  it('splits leading guillemet matan blocks cleanly', () => {
    const raw = '«الحمد لله رب العالمين الرحمن الرحيم» ابتدأ المصنف كتابه بالحمدلة اقتداء بالقرآن.';
    const parsed = parseMatanAndSyarah(raw);
    expect(parsed.matanAr).toContain('الحمد لله');
    expect(parsed.syarahAr).toContain('ابتدأ المصنف');
  });

  it('keeps plain syarah intact when no matan marker exists', () => {
    const raw = 'اعلم أن العلم من أشرف المراتب.';
    const parsed = parseMatanAndSyarah(raw);
    expect(parsed.matanAr).toBeNull();
    expect(parsed.syarahAr).toBe(raw);
  });

  it('cleans Turath heading spans and strips raw HTML tags safely', () => {
    const raw =
      'بسم الله\n<span data-type="title" id=toc-1>مقدمة</span>\n<script>alert(1)</script>قال الشيخ.';
    const cleaned = cleanUpstreamKitabText(raw);
    expect(cleaned).toContain('﴿ مقدمة ﴾');
    expect(cleaned).not.toContain('<span');
    expect(cleaned).not.toContain('<script');
  });

  it('builds academic citations without exposing upstream MCP internals', () => {
    const cite = buildAcademicCitation({
      authorNameLatin: 'Syaikh Nawawi al-Bantani',
      titleLatin: 'Kasyifatus Saja',
      volumeNumber: 1,
      pageNumber: 12,
      editionInfo: 'Edisi Tahqiq',
    });
    expect(cite).toContain('Syaikh Nawawi al-Bantani');
    expect(cite).toContain('Juz 1, hlm. 12');
    expect(cite.toLowerCase()).not.toContain('shamela');
    expect(cite.toLowerCase()).not.toContain('mcp');
  });
});

describe('Maktabah Catalog Integrity', () => {
  it('covers all 41 discipline categories (40 classical + Kitab Nusantara) with unique slugs', () => {
    expect(MAKTABAH_CATEGORIES).toHaveLength(41);
    const ids = new Set(MAKTABAH_CATEGORIES.map((c) => c.shamelaCategoryId));
    const slugs = new Set(MAKTABAH_CATEGORIES.map((c) => c.slug));
    expect(ids.size).toBe(41);
    expect(slugs.size).toBe(41);
    expect(slugs.has('kitab-nusantara')).toBe(true);
  });

  it('sample pages strip harakat deterministically without losing text', () => {
    const first = SAMPLE_MAKTABAH_BOOKS[0]?.pages[0];
    expect(first).toBeDefined();
    if (!first) return;
    const gundul = stripArabicDiacritics(first.bodyDiacritizedAr);
    expect(gundul.length).toBeGreaterThan(20);
    expect(gundul).not.toMatch(/[\u064B-\u065F]/);
  });
});
