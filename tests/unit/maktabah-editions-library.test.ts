import { describe, expect, it } from 'vitest';
import {
  getAvailableEditions,
  getEditionLabel,
  getEditionShortLabel,
  isEditionCode,
  resolveEditionForBook,
} from '@/lib/maktabah/editions';
import { isValidArabicCet3Book, mapCet3CategoryToLocalId } from '@/lib/maktabah/cet3-filter';
import { splitTextWithStabilo } from '@/lib/maktabah/highlight-matcher';
import { buildKitabA4PdfHtml } from '@/lib/maktabah/pdf-a4-template';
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

  it('filters out non-Arabic and translation-only cet3 entries and maps real Arabic categories', () => {
    expect(
      isValidArabicCet3Book({
        lang: 'ar',
        title: 'English- Sahih International',
        authorName: 'مؤلف غير محدد',
        categoryNames: ['التفاسير والترجمات'],
      }),
    ).toBe(false);
    expect(
      isValidArabicCet3Book({
        lang: 'ar',
        title: 'الترجمة البورمية-',
        authorName: 'مؤلف غير محدد',
        categoryNames: ['الترجمات'],
      }),
    ).toBe(false);
    expect(
      isValidArabicCet3Book({
        lang: 'ar',
        title: 'أحكام القرآن للجصاص',
        authorName: 'الجصاص',
        categoryNames: ['التفاسير'],
      }),
    ).toBe(true);
    // Accepts classic Arabic books even when upstream leaves `authors: []` empty.
    expect(
      isValidArabicCet3Book({
        lang: 'ar',
        title: 'بغية المسترشدين في تلخيص فتاوى بعض الأئمة المتأخرين',
        authorName: '',
        categoryNames: [],
      }),
    ).toBe(true);
    expect(mapCet3CategoryToLocalId(['التفاسير'], 'تفسير ابن كثير')).toBe('mcat-3');
    expect(mapCet3CategoryToLocalId([], 'الأربعين النووية في الأحاديث')).toBe('mcat-6');
  });

  it('highlights matching Arabic phrases inline including across harakat differences', () => {
    const spans = splitTextWithStabilo('الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ', [
      { selectedTextAr: 'الحمد لله', highlightColor: 'yellow', noteText: 'Pembuka' },
    ]);
    expect(spans.some((s) => s.highlightColor === 'yellow' && s.text.includes('الْحَمْدُ'))).toBe(
      true,
    );
    expect(spans.map((s) => s.text).join('')).toBe('الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ');
  });

  it('builds XSS-safe A4 continuous-reflow PDF HTML without leaking provider names', () => {
    const html = buildKitabA4PdfHtml(
      {
        titleAr: 'كتاب <script>alert(1)</script> الفقه',
        titleLatin: 'Kitab al-Fiqh',
        authorNameAr: 'الإمام الشافعي',
        authorNameLatin: 'Imam al-Syafii',
        categoryNameId: 'Fikih Syafi’i',
        bookInfoAr: null,
        volumeNumber: 1,
        editionCode: 'cet3',
        fromPage: 1,
        toPage: 2,
      },
      [{ id: 't1', parentId: null, level: 1, titleAr: 'المقدمة', volumeNumber: 1, pageNumber: 1 }],
      [
        {
          id: 'p1',
          bookId: 'b1',
          volumeNumber: 1,
          pageNumber: 1,
          bodyRawAr: 'بسم الله',
          matanAr: null,
          syarahAr: 'بسم الله الرحمن الرحيم',
          footnotesAr: null,
          bodyDiacritizedAr: null,
          citationText: 'Kitab',
          isCuratedLocal: false,
          cachedTranslationModern: null,
          cachedTranslationPesantren: null,
        },
      ],
      { includeHarakat: true, showSourceMarkers: false },
    );

    expect(html).toContain('size: A4;');
    expect(html).not.toContain('fonts.googleapis.com');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html.toLowerCase()).not.toContain('ketabonline');
    expect(html.toLowerCase()).not.toContain('shamela');
    expect(html.toLowerCase()).not.toContain('turath.io');
    expect(html).not.toContain('class="src-ref"');

    const withEmbedded = buildKitabA4PdfHtml(
      {
        titleAr: 'كتاب الفقه',
        titleLatin: 'Kitab al-Fiqh',
        authorNameAr: 'الإمام الشافعي',
        authorNameLatin: 'Imam al-Syafii',
        categoryNameId: 'Fikih Syafi’i',
        bookInfoAr: null,
        volumeNumber: 1,
        editionCode: 'cet2',
        fromPage: 1,
        toPage: 1,
      },
      [],
      [],
      {
        includeHarakat: true,
        showSourceMarkers: false,
        embeddedFontCss: "@font-face { font-family: 'Amiri'; src: url('data:font/ttf;base64,AA=='); }",
      },
    );
    expect(withEmbedded).toContain("data:font/ttf;base64,AA==");
  });
});
