import { describe, expect, it } from 'vitest';
import { cleanUpstreamKitabText } from '@/lib/maktabah/parser';
import {
  buildCleanPageCopyText,
  parseKitabPageBlocks,
  tokenizeKitabInline,
} from '@/lib/maktabah/typesetter';

describe('smart structural typesetter', () => {
  it('promotes title-only page (Turath 37648 p.2) to centered chapter_divider_page', () => {
    const cleaned = cleanUpstreamKitabText(
      '<span data-type="title" id=toc-2>فضل العلم والعلماء</span>',
    );
    const blocks = parseKitabPageBlocks(cleaned, [{ titleAr: 'فضل العلم والعلماء', level: 2 }]);

    expect(blocks).toEqual([
      {
        type: 'chapter_divider_page',
        title: 'فضل العلم والعلماء',
        subtitle: undefined,
      },
    ]);
  });

  it('parses Basmalah, Zukhruf chapter title, hadith quote, and inline Quran verse (Turath 35120 p.1)', () => {
    const raw = [
      'بسم الله الرحمن الرحيم',
      '<span data-type="title" id=toc-1>مقدمة</span>',
      'قال الشيخ الإمام: القائل: «مَنْ يُرِدِ اللهُ بِهِ خَيْرًا يُفَقِّهْهُ فِي الدِّينِ»؛ ﴿وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ﴾ [البقرة: ١٨٦].',
    ].join('\n');

    const blocks = parseKitabPageBlocks(cleanUpstreamKitabText(raw), [
      { titleAr: 'مقدمة', level: 1 },
    ]);

    expect(blocks[0]).toEqual({ type: 'basmalah', text: 'بسم الله الرحمن الرحيم' });
    expect(blocks[1]).toEqual({ type: 'chapter_title', title: 'مقدمة' });
    expect(blocks[2]?.type).toBe('paragraph');

    if (blocks[2]?.type === 'paragraph') {
      expect(blocks[2].segments.some((s) => s.type === 'hadith_quote')).toBe(true);
      expect(blocks[2].segments.some((s) => s.type === 'quran')).toBe(true);
    }
  });

  it('handles stray bullet before heading and auto-bolds mamzuj matan (Turath 35120 p.6)', () => {
    const rawAlreadyCached = [
      '﴿ كتاب أحكام الطهارة ﴾',
      'والكتاب لغة مصدر.',
      '•',
      '﴿  أنواع المياه ﴾',
      'فقال: (المياهُ التي يجوز) أي يصحُّ (التطهير بها سبعُ مِياه: ماءُ السماءِ) أي النازل منها، وهو المطر (١).',
    ].join('\n\n');

    const blocks = parseKitabPageBlocks(rawAlreadyCached, [
      { titleAr: 'كتاب أحكام الطهارة', level: 1 },
      { titleAr: '• أنواع المياه', level: 2 },
    ]);

    expect(blocks[0]).toEqual({ type: 'chapter_title', title: 'كتاب أحكام الطهارة' });
    expect(blocks[1]?.type).toBe('paragraph');
    expect(blocks[2]).toEqual({ type: 'section_title', title: 'أنواع المياه' });
    expect(blocks[3]?.type).toBe('paragraph');

    if (blocks[3]?.type === 'paragraph') {
      const mamzuj = blocks[3].segments.filter((s) => s.type === 'mamzuj').map((s) => s.content);
      const refs = blocks[3].segments.filter((s) => s.type === 'footnote_ref').map((s) => s.content);
      expect(mamzuj).toEqual(['(المياهُ التي يجوز)', '(التطهير بها سبعُ مِياه: ماءُ السماءِ)']);
      expect(refs).toEqual(['(١)']);
    }
  });

  it('does not falsely bold honorifics, dates, or footnote markers as mamzuj matan', () => {
    const segs = tokenizeKitabInline(
      'قال الغزي (ت ٩١٨ هـ) (رحمه الله) (سورة التوبة) (٢) ثم قال: (والمستعمل)',
    );
    const mamzuj = segs.filter((s) => s.type === 'mamzuj').map((s) => s.content);
    const refs = segs.filter((s) => s.type === 'footnote_ref').map((s) => s.content);

    expect(mamzuj).toEqual(['(والمستعمل)']);
    expect(refs).toEqual(['(٢)']);
  });

  it('classifies chapter and section headings using Arabic prefixes even without TOC hints', () => {
    const blocks = parseKitabPageBlocks('﴿ كتاب البيوع ﴾\n\nالبيع لغة مقابلة شيء بشيء.\n\n﴿ فصل في شروط البيع ﴾\n\nوشروطه ثلاثة.');
    expect(blocks[0]).toEqual({ type: 'chapter_title', title: 'كتاب البيوع' });
    expect(blocks[2]).toEqual({ type: 'section_title', title: 'فصل في شروط البيع' });
  });

  it('strips bullet prefix right before Turath span heading in cleanUpstreamKitabText', () => {
    const cleaned = cleanUpstreamKitabText('•<span data-type="title" id=toc-3> أنواع المياه</span>');
    expect(cleaned).toBe('﴿  أنواع المياه ﴾');
  });

  it('builds clean copy text honoring Harakat toggle and citation footer', () => {
    const text = buildCleanPageCopyText({
      matanAr: 'بِسْمِ اللّٰهِ',
      syarahAr: '﴿ مقدمة ﴾\n\nفَقَالَ الْمُصَنِّفُ',
      footnotesAr: '(١) تعليق',
      citationText: 'al-Ghazi, Fath al-Qarib, Juz 1, hlm. 1.',
      showHarakat: false,
      tocEntriesForPage: [{ titleAr: 'مقدمة', level: 1 }],
    });

    expect(text).not.toContain('﴿ مقدمة ﴾');
    expect(text).toContain('مقدمة');
    expect(text).toContain('بسم الله');
    expect(text).toContain('[Sumber: al-Ghazi, Fath al-Qarib, Juz 1, hlm. 1.]');
  });
});
