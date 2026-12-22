import { describe, expect, it } from 'vitest';
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildPersonJsonLd,
  serializeJsonLd,
} from '@/lib/seo';
import { buildSocialShareLinks } from '@/lib/share';

describe('JSON-LD SEO builders', () => {
  it('builds valid BreadcrumbList schema with 1-indexed positions', () => {
    const ld = buildBreadcrumbJsonLd([
      { name: 'Beranda', path: '/' },
      { name: 'Wacana', path: '/wacana' },
    ]);
    expect(ld['@type']).toBe('BreadcrumbList');
    const items = ld['itemListElement'] as { position: number; name: string }[];
    expect(items).toHaveLength(2);
    expect(items[0]?.position).toBe(1);
    expect(items[1]?.position).toBe(2);
  });

  it('builds valid Article schema', () => {
    const ld = buildArticleJsonLd({
      slug: 'kasyifatus-saja',
      title: 'Kasyifatus Saja',
      excerpt: 'Ulasan singkat.',
      authorName: 'KH. Zulfa Mustofa',
      publishedAt: '2026-12-19',
      imagePath: '/images/hero-manuscript.jpg',
    });
    expect(ld['@type']).toBe('Article');
    expect(ld['headline']).toBe('Kasyifatus Saja');
  });

  it('builds valid Person schema with birth/death years', () => {
    const ld = buildPersonJsonLd({
      slug: 'kh-hasyim-asyari',
      name: 'KH. Hasyim Asy’ari',
      description: 'Pendiri PP. Tebuireng',
      birthYear: 1871,
      deathYear: 1947,
      imagePath: '/images/portrait-ulama-2.jpg',
    });
    expect(ld['@type']).toBe('Person');
    expect(ld['birthDate']).toBe('1871');
    expect(ld['deathDate']).toBe('1947');
  });

  it('builds properly encoded social share URLs for WhatsApp, X, Facebook, Telegram, and LinkedIn', () => {
    const links = buildSocialShareLinks({
      url: 'https://nahdlatutturats.id/wacana/kasyifatus-saja',
      title: 'Bedah Kitab Kasyifatus Saja & Sanadnya',
      summary: 'Kajian filologi karya Syaikh Nawawi al-Bantani.',
    });
    expect(links.whatsapp).toContain('https://wa.me/?text=');
    expect(links.whatsapp).toContain(encodeURIComponent('https://nahdlatutturats.id/wacana/kasyifatus-saja'));
    expect(links.x).toContain('https://twitter.com/intent/tweet?');
    expect(links.facebook).toContain('https://www.facebook.com/sharer/sharer.php?u=');
    expect(links.telegram).toContain('https://t.me/share/url?');
    expect(links.linkedin).toContain('https://www.linkedin.com/sharing/share-offsite/?url=');
  });
});

describe('serializeJsonLd (anti script-breakout XSS)', () => {
  it('neutralizes a closing script tag from database content', () => {
    const payload = { name: '</script><script>alert(1)</script>' };
    const output = serializeJsonLd(payload);

    expect(output).not.toMatch(/<\/script/i);
    expect(output).not.toContain('<');
    expect(JSON.parse(output)).toEqual(payload);
  });

  it('escapes HTML-significant characters and line separators losslessly', () => {
    const payload = { text: 'a & b > c \u2028 d \u2029 e', arabic: 'الأم للشافعي' };
    const output = serializeJsonLd(payload);

    expect(output).not.toMatch(/[<>&\u2028\u2029]/);
    expect(JSON.parse(output)).toEqual(payload);
  });
});
