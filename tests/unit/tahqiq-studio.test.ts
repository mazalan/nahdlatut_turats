import { describe, expect, it } from 'vitest';
import type { DigitizationPageRow, DigitizationProjectSummary } from '@/lib/dal/digitization';
import {
  buildMarkdownEdition,
  buildTeiXmlEdition,
  escapeXml,
  formatApparatusFootnotesAr,
} from '@/lib/digitization/exporter';
import { resolveSafeLocalUploadPath } from '@/lib/media/image-utils';
import {
  apparatusNoteSchema,
  composeUnifiedArabicText,
  digitizationCodicologyUpdateSchema,
} from '@/lib/validators/digitization';

const SAMPLE_PROJECT: DigitizationProjectSummary = {
  id: 'dproj-test-1',
  titleAr: 'كاشفة السجا <script>alert(1)</script>',
  titleLatin: 'Kasyifatus Saja',
  authorNameAr: 'الشيخ محمد نووي البنتني',
  authorNameLatin: 'Syaikh Nawawi al-Bantani',
  categoryId: 'mcat-41',
  categoryNameId: 'Kitab Nusantara',
  scriptType: 'pegon',
  editionInfo: 'Tahqiq Nahdlatut Turats',
  codicologyJson: {
    siglum: 'NT-MS-001',
    repository: 'PP. Tebuireng',
    material: 'Dluwang',
    watermark: 'Pro Patria',
    dimensionsCm: '21 x 16 cm',
    colophonDate: '1312 H',
  },
  witnessesJson: [{ code: 'أ', label: 'Naskah Induk Banten' }],
  status: 'reviewing',
  totalPages: 1,
  processedPages: 1,
  reviewedPages: 1,
  publishedBookId: null,
  publishedBookSlug: null,
  createdAt: '2026-12-21T00:00:00.000Z',
  updatedAt: '2026-12-21T00:00:00.000Z',
};

const SAMPLE_PAGE: DigitizationPageRow = {
  id: 'dpage-1',
  projectId: 'dproj-test-1',
  pageNumber: 1,
  imageR2Key: 'local/digitize/2026/12/test.webp',
  imageUrl: '/api/media/file/local/digitize/2026/12/test.webp',
  status: 'reviewed',
  headingAr: 'مقدمة المؤلف',
  matanAr: 'فصل في أركان الإسلام',
  syarahAr: 'بسم الله الرحمن الرحيم',
  footnotesAr: null,
  unifiedTextAr: 'بسم الله الرحمن الرحيم\n\nفصل في أركان الإسلام',
  rawOcrSnapshot: 'بسم الله الرحمن',
  catchwordAr: 'والثاني',
  apparatusNotes: [
    {
      id: 'app-1',
      kind: 'takhrij_hadis',
      anchorText: 'أركان الإسلام',
      noteAr: 'أخرجه البخاري في صحيحه',
      sourceProvider: 'shamela',
      sourceCitation: 'صحيح البخاري، ج ١، ص ١٢',
      verified: true,
    },
  ],
  regionAnnotations: [],
  uncertainWords: [],
  ocrModelUsed: 'gemini-2.5-flash',
  errorMessage: null,
  updatedAt: '2026-12-21T00:00:00.000Z',
};

describe('Studio Tahqiq & Kodikologi Utilities', () => {
  it('composes unified long-form Arabic text cleanly', () => {
    const out = composeUnifiedArabicText({
      headingAr: 'باب الطهارة',
      matanAr: 'المياه التي يجوز بها التطهير',
      syarahAr: 'اعلم أن المياه سبعة',
      footnotesAr: '(١) حاشية',
    });
    expect(out).toContain('باب الطهارة');
    expect(out).toContain('[متن]');
    expect(out).toContain('اعلم أن المياه سبعة');
    expect(out).toContain('(١) حاشية');
  });

  it('escapes XML safely in TEI-XML P5 export and includes codicology & apparatus', () => {
    expect(escapeXml('<tag attr="1">&')).toBe('&lt;tag attr=&quot;1&quot;&gt;&amp;');
    const xml = buildTeiXmlEdition(SAMPLE_PROJECT, [SAMPLE_PAGE]);
    expect(xml).toContain('<TEI xmlns="http://www.tei-c.org/ns/1.0"');
    expect(xml).not.toContain('<script>');
    expect(xml).toContain('&lt;script&gt;');
    expect(xml).toContain('<idno>NT-MS-001</idno>');
    expect(xml).toContain('<fw type="catch">والثاني</fw>');
    expect(xml).toContain('<app type="takhrij_hadis">');
  });

  it('formats numbered Arabic-Indic apparatus footnotes and Markdown export', () => {
    const notes = formatApparatusFootnotesAr(SAMPLE_PAGE);
    expect(notes).toContain('(١)');
    expect(notes).toContain('صحيح البخاري، ج ١، ص ١٢');
    const md = buildMarkdownEdition(SAMPLE_PROJECT, [SAMPLE_PAGE]);
    expect(md).toContain('## Kasyifatus Saja');
    expect(md).toContain('التعقيبة (Catchword)');
  });

  it('validates codicology & apparatus schemas with Zod allow-list', () => {
    expect(
      apparatusNoteSchema.safeParse({
        id: 'app-1',
        kind: 'furuq',
        anchorText: 'الكتاب',
        noteAr: 'في نسخة ب: الكتيب',
        sourceProvider: 'turath',
        verified: true,
      }).success,
    ).toBe(true);

    expect(
      digitizationCodicologyUpdateSchema.safeParse({
        projectId: 'dproj-1234',
        categoryId: 'mcat-41',
        codicology: { siglum: 'NT-01', material: 'Dluwang' },
      }).success,
    ).toBe(true);
  });

  it('safely resolves local scan keys for deletion while blocking traversal', () => {
    const valid = resolveSafeLocalUploadPath(
      'local/digitize/2026/12/a1b2c3d4.webp'.split('/'),
    );
    expect(valid).toContain('/storage/uploads/local/digitize/2026/12/a1b2c3d4.webp');
    expect(resolveSafeLocalUploadPath(['local', '..', '..', '.env'])).toBeNull();
    expect(resolveSafeLocalUploadPath([])).toBeNull();
  });
});
