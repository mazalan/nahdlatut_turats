import { describe, expect, it } from 'vitest';
import { sanitizeRichText } from '@/lib/sanitize';

describe('Rich-text XSS sanitizer', () => {
  it('strips script tags, inline handlers, and javascript URLs', () => {
    const dirty =
      '<p onclick="alert(1)">Halo</p><script>alert("xss")</script><a href="javascript:alert(1)">klik</a>';
    const clean = sanitizeRichText(dirty);
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('javascript:');
    expect(clean).toContain('<p>Halo</p>');
  });

  it('preserves Arabic RTL attributes and hardens external links', () => {
    const input =
      '<blockquote lang="ar" dir="rtl">بِسْمِ اللّٰهِ</blockquote><a href="https://example.org">Ref</a>';
    const clean = sanitizeRichText(input);
    expect(clean).toContain('lang="ar"');
    expect(clean).toContain('dir="rtl"');
    expect(clean).toContain('rel="noopener noreferrer nofollow"');
    expect(clean).toContain('target="_blank"');
  });
});
