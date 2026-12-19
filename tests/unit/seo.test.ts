import { describe, expect, it } from 'vitest';
import { buildArticleJsonLd, buildBreadcrumbJsonLd, buildPersonJsonLd } from '@/lib/seo';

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
});
