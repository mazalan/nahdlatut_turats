import { describe, expect, it } from 'vitest';
import {
  extractShortEdition,
  hasDistinctLatinTitle,
  isArabicDominant,
  parseBookInfoAr,
} from '@/lib/maktabah/info-parser';

const SAMPLE_INFO_35120 = [
  'الكتاب: فتح القريب المجيب في شرح ألفاظ التقريب = القول المختار في شرح غاية الاختصار (ويعرف بشرح ابن قاسم على متن أبي شجاع)',
  'المؤلف: محمد بن قاسم بن محمد بن محمد، أبو عبد الله، شمس الدين الغزي، ويعرف بابن قاسم وبابن الغرابيلي (ت ٩١٨ هـ)',
  'بعناية: بسام عبد الوهاب الجابي [ت ١٤٣٨ هـ]',
  'الناشر: الجفان والجابي للطباعة والنشر، دار ابن حزم للطباعة والنشر والتوزيع، بيروت - لبنان',
  'الطبعة: الأولى، ١٤٢٥ هـ - ٢٠٠٥ م',
  'عدد الأجزاء: ١',
  'أعده للشاملة: واسم كان الإندونيسي',
  '[ترقيم الكتاب موافق للمطبوع]',
].join('\n');

const SAMPLE_INFO_37648 = [
  'الكتاب: أثر الاختلاف في القواعد الأصولية في اختلاف الفقهاء',
  'المؤلف: محمد حسن عبد الغفار',
  'مصدر الكتاب: دروس صوتية قام بتفريغها موقع الشبكة الإسلامية',
  'http://www.islamweb.net',
  '[الكتاب مرقم آليا، ورقم الجزء هو رقم الدرس - ١١ درسا]',
].join('\n');

describe('maktabah bibliography parser & helpers', () => {
  it('parses real Turath 35120 bibliography fields cleanly', () => {
    const entries = parseBookInfoAr(SAMPLE_INFO_35120);
    const byKey = new Map(entries.map((e) => [e.key, e]));

    expect(byKey.get('title')?.value).toContain('فتح القريب المجيب');
    expect(byKey.get('author')?.value).toContain('شمس الدين الغزي');
    expect(byKey.get('editor')?.labelId).toBe('Pentahqiq / Editor');
    expect(byKey.get('editor')?.value).toContain('بسام عبد الوهاب الجابي');
    expect(byKey.get('publisher')?.value).toContain('دار ابن حزم');
    expect(byKey.get('edition')?.value).toContain('١٤٢٥ هـ');
    expect(byKey.get('volumes')?.value).toBe('١');
    expect(byKey.get('prepared_by')?.value).toContain('واسم كان الإندونيسي');
    expect(byKey.get('note')?.value).toBe('ترقيم الكتاب موافق للمطبوع');
  });

  it('attaches standalone http(s) URL to source row for Turath 37648', () => {
    const entries = parseBookInfoAr(SAMPLE_INFO_37648);
    const source = entries.find((e) => e.key === 'source');
    const note = entries.find((e) => e.key === 'note');

    expect(source?.value).toContain('الشبكة الإسلامية');
    expect(source?.url).toBe('http://www.islamweb.net/');
    expect(note?.value).toBe('الكتاب مرقم آليا، ورقم الجزء هو رقم الدرس - ١١ درسا');
  });

  it('never promotes non-http(s) URLs into clickable links', () => {
    const entries = parseBookInfoAr('مصدر الكتاب: مرجع\njavascript:alert(1)');
    const source = entries.find((e) => e.key === 'source');

    expect(source?.url).toBeNull();
  });

  it('handles empty or null metadata safely', () => {
    expect(parseBookInfoAr(null)).toEqual([]);
    expect(parseBookInfoAr('   \n  ')).toEqual([]);
    expect(extractShortEdition(null)).toBeNull();
  });

  it('extracts concise publisher/edition label', () => {
    expect(extractShortEdition(SAMPLE_INFO_35120)).toContain('الناشر: الجفان والجابي');
    expect(extractShortEdition(SAMPLE_INFO_37648)).toBeNull();
  });

  it('detects distinct Latin titles and avoids duplicate Arabic display', () => {
    expect(
      hasDistinctLatinTitle('كاشفة السجا في شرح سفينة النجا', 'Kasyifatus Saja fi Syarhi Safinatin Naja'),
    ).toBe(true);
    expect(
      hasDistinctLatinTitle('فتح القريب المجيب', 'فتح القريب المجيب'),
    ).toBe(false);
    expect(
      hasDistinctLatinTitle('فتح القريب المجيب', 'فتح القريب المجيب في شرح ألفاظ التقريب'),
    ).toBe(false);
    expect(hasDistinctLatinTitle('فتح القريب المجيب', '')).toBe(false);
  });

  it('classifies Arabic vs Latin dominance accurately', () => {
    expect(isArabicDominant('محمد بن قاسم الغزي')).toBe(true);
    expect(isArabicDominant('Syaikh Nawawi al-Bantani')).toBe(false);
    expect(isArabicDominant('')).toBe(false);
  });
});
