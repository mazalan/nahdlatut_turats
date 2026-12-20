import { describe, expect, it } from 'vitest';
import { sanitizeRichText } from '@/lib/sanitize';
import { detectMimeFromMagicBytes, verifyMagicBytes } from '@/lib/storage/magic-bytes';
import { isReservedSlug, pageSaveSchema, postSaveSchema, slugifyTitle } from '@/lib/validators/cms';

describe('CMS Magic Bytes Validator', () => {
  it('recognizes authentic JPEG, PNG, WebP, and PDF headers', () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);
    const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);

    expect(detectMimeFromMagicBytes(jpeg)).toBe('image/jpeg');
    expect(verifyMagicBytes(png, 'image/png').valid).toBe(true);
    expect(verifyMagicBytes(webp, 'image/webp').valid).toBe(true);
    expect(verifyMagicBytes(pdf, 'application/pdf').valid).toBe(true);
  });

  it('rejects spoofed MIME types and empty/executable buffers', () => {
    const htmlPayload = new TextEncoder().encode('<script>alert(1)</script>');
    expect(verifyMagicBytes(htmlPayload, 'image/jpeg').valid).toBe(false);

    const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(verifyMagicBytes(pngHeader, 'application/pdf').valid).toBe(false);
    expect(detectMimeFromMagicBytes(new Uint8Array([]))).toBeNull();
  });
});

describe('CMS Tiptap HTML Sanitizer', () => {
  it('preserves Arabic RTL blocks, callouts, tables, and safe links', () => {
    const dirty = `
      <div data-arabic-block="true"><p>بِسْمِ اللّٰهِ</p></div>
      <aside data-callout="tahqiq"><p>Catatan tahqiq.</p></aside>
      <table><thead><tr><th>Kitab</th></tr></thead><tbody><tr><td>Safinah</td></tr></tbody></table>
      <p><a href="https://nahdlatutturats.id">Rujukan</a></p>
    `;
    const clean = sanitizeRichText(dirty);
    expect(clean).toContain('lang="ar"');
    expect(clean).toContain('dir="rtl"');
    expect(clean).toContain('data-callout="tahqiq"');
    expect(clean).toContain('<table>');
    expect(clean).toContain('rel="noopener noreferrer nofollow"');
  });

  it('strips scripts, inline handlers, javascript URIs, and iframes', () => {
    const xss =
      '<p onclick="alert(1)">Aman</p><script>steal()</script><iframe src="https://evil.test"></iframe><a href="javascript:alert(1)">Klik</a><img src="javascript:evil()" onerror="x()">';
    const clean = sanitizeRichText(xss);
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('<iframe');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('onerror');
    expect(clean).not.toContain('javascript:');
  });
});

describe('CMS Validators & Reserved Slugs', () => {
  it('slugifies titles and blocks reserved system routes on static pages', () => {
    expect(slugifyTitle('Kajian Sanad & Manuskrip Jawa!')).toBe('kajian-sanad-manuskrip-jawa');
    expect(isReservedSlug('admin')).toBe(true);
    expect(isReservedSlug('kitab')).toBe(true);
    expect(isReservedSlug('tentang-kami')).toBe(false);

    const blockedPage = pageSaveSchema.safeParse({
      title: 'Halaman Konflik',
      slug: 'admin',
      bodyHtml: '<p>Test</p>',
      status: 'draft',
      template: 'default',
      noIndex: false,
    });
    expect(blockedPage.success).toBe(false);
  });

  it('accepts valid post payload and rejects invalid canonical URLs', () => {
    const ok = postSaveSchema.safeParse({
      title: 'Naskah Pegon Abad ke-19',
      slug: 'naskah-pegon-abad-19',
      categoryId: 'cat-artikel',
      excerpt: 'Catatan filologis tentang manuskrip pesantren di pesisir utara Jawa.',
      bodyHtml: '<p>Isi kajian</p>',
      status: 'draft',
      tagNames: ['pegon', 'filologi'],
    });
    expect(ok.success).toBe(true);

    const bad = postSaveSchema.safeParse({
      title: 'Naskah Pegon Abad ke-19',
      slug: 'naskah-pegon-abad-19',
      categoryId: 'cat-artikel',
      excerpt: 'Catatan filologis tentang manuskrip pesantren di pesisir utara Jawa.',
      bodyHtml: '<p>Isi kajian</p>',
      status: 'draft',
      canonicalUrl: 'javascript:alert(1)',
    });
    expect(bad.success).toBe(false);
  });
});
