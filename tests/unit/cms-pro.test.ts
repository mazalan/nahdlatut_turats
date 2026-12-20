import { describe, expect, it } from 'vitest';
import { extractAndInjectHeadings, slugifyAuthorName } from '@/lib/editorial/toc';
import {
  computeSavedPercent,
  detectSupportedImageMagic,
  resolveSafeLocalUploadPath,
} from '@/lib/media/image-utils';
import { sanitizeRichText } from '@/lib/sanitize';
import { pageSaveSchema, postSaveSchema, quickCategorySchema } from '@/lib/validators/cms';

describe('Editorial TOC Extractor & Author Slug', () => {
  it('extracts H2 and H3 headings, injects unique IDs, and adds scroll-mt-24', () => {
    const input =
      '<h2>Pendahuluan</h2><p>Isi</p><h3>Sub Bab</h3><h2>Pendahuluan</h2><h4>Ignored</h4>';
    const result = extractAndInjectHeadings(input);

    expect(result.headings).toEqual([
      { id: 'pendahuluan', text: 'Pendahuluan', level: 2 },
      { id: 'sub-bab', text: 'Sub Bab', level: 3 },
      { id: 'pendahuluan-2', text: 'Pendahuluan', level: 2 },
    ]);
    expect(result.html).toContain('id="pendahuluan"');
    expect(result.html).toContain('id="pendahuluan-2"');
    expect(result.html).toContain('scroll-mt-24');
  });

  it('produces clean deterministic author slugs', () => {
    expect(slugifyAuthorName('KH. Zulfa Mustofa')).toBe('kh-zulfa-mustofa');
    expect(slugifyAuthorName('Dr. Zainul Milal')).toBe('dr-zainul-milal');
  });
});

describe('CMS Pro Sanitizer (OWASP XSS + Pro Blocks)', () => {
  it('allows H1-H6, multi-column, turats embed, arabic RTL, and converts YouTube to nocookie', () => {
    const html = `
      <h1>Judul</h1><h5>Label</h5>
      <div data-arabic-block="true"><p>النص العربي</p></div>
      <div data-columns="2" class="cms-columns cms-columns-2"><div data-column="true"><p>A</p></div><div data-column="true"><p>B</p></div></div>
      <iframe src="https://www.youtube.com/embed/abc12345"></iframe>
      <iframe src="https://evil.example/steal"></iframe>
      <script>alert(1)</script>
    `;
    const clean = sanitizeRichText(html);

    expect(clean).toContain('<h1>Judul</h1>');
    expect(clean).toContain('<h5>Label</h5>');
    expect(clean).toContain('lang="ar" dir="rtl"');
    expect(clean).toContain('data-columns="2"');
    expect(clean).toContain('https://www.youtube-nocookie.com/embed/abc12345');
    expect(clean).not.toContain('evil.example');
    expect(clean).not.toContain('<script>');
  });
});

describe('CMS Pro Validators (Multi-Category, Post Format, Visual Page Mode)', () => {
  it('accepts multi-category resensi post with structured review metadata', () => {
    const parsed = postSaveSchema.safeParse({
      title: 'Resensi Kitab Kasyifatus Saja',
      slug: 'resensi-kasyifatus-saja',
      categoryId: 'cat-resensi',
      categoryIds: ['cat-resensi', 'cat-fikih'],
      postFormat: 'resensi',
      meta: {
        bookTitle: 'Kasyifatus Saja',
        bookAuthor: 'Syaikh Nawawi al-Bantani',
        rating: 5,
        pageCount: 240,
      },
      excerpt: 'Ulasan mendalam tentang syarah Safinatun Naja karya ulama besar Banten.',
      bodyHtml: '<h2>Pembahasan</h2><p>Isi artikel lengkap.</p>',
      status: 'published',
    });

    expect(parsed.success).toBe(true);
  });

  it('validates inline quick category creation with hex color', () => {
    const ok = quickCategorySchema.safeParse({
      name: 'Tasawuf Nusantara',
      type: 'artikel',
      color: '#14533b',
    });
    expect(ok.success).toBe(true);

    const badColor = quickCategorySchema.safeParse({
      name: 'Invalid',
      color: 'red; background:url(x)',
    });
    expect(badColor.success).toBe(false);
  });

  it('supports visual editorMode for Puck pages', () => {
    const parsed = pageSaveSchema.safeParse({
      title: 'Program Wakaf Digitalisasi',
      slug: 'program-wakaf',
      editorMode: 'visual',
      bodyHtml: '<p></p>',
      bodyJson: { root: { props: {} }, content: [] },
      status: 'published',
      template: 'landing',
    });
    expect(parsed.success).toBe(true);
  });
});

describe('Image Pipeline Security & Compression Helpers', () => {
  it('detects JPEG/PNG/WebP magic bytes and rejects fake HTML/SVG payloads', () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    const svg = new TextEncoder().encode('<svg onload=alert(1)></svg>');

    expect(detectSupportedImageMagic(jpeg)).toBe('image/jpeg');
    expect(detectSupportedImageMagic(webp)).toBe('image/webp');
    expect(detectSupportedImageMagic(svg)).toBeNull();
  });

  it('prevents path traversal on local media route and computes savings accurately', () => {
    expect(resolveSafeLocalUploadPath(['media', '2026', '12', 'abc.webp'])).not.toBeNull();
    expect(resolveSafeLocalUploadPath(['..', '..', '.env'])).toBeNull();
    expect(resolveSafeLocalUploadPath(['media', '../secret.webp'])).toBeNull();
    expect(computeSavedPercent(4_000_000, 600_000)).toBe(85);
  });
});
