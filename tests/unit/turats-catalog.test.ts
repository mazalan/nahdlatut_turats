import { describe, expect, it } from 'vitest';
import { filterManuscripts, MANUSCRIPTS } from '@/lib/data/turats-data';
import { buildBookJsonLd, buildEventJsonLd } from '@/lib/seo';

describe('Manuscript catalog & Sprint 3 SEO', () => {
  it('filters manuscripts by script and status', () => {
    const pegonDigital = filterManuscripts(MANUSCRIPTS, { script: 'pegon', status: 'digital' });
    expect(pegonDigital.length).toBeGreaterThanOrEqual(2);
    const restoration = filterManuscripts(MANUSCRIPTS, { status: 'restoration' });
    expect(restoration).toHaveLength(1);
    expect(restoration[0]?.inventoryCode).toBe('NT-MNS-0145');
  });

  it('matches inventory code case-insensitively', () => {
    const found = filterManuscripts(MANUSCRIPTS, { query: 'nt-mns-0482' });
    expect(found).toHaveLength(1);
    expect(found[0]?.slug).toBe('siraj-ath-thalibin');
  });

  it('builds Book and Event JSON-LD cleanly', () => {
    const book = buildBookJsonLd({
      slug: 'siraj-ath-thalibin',
      title: 'Siraj ath-Thalibin',
      authorName: 'Syekh Ihsan Jampes',
      description: 'Syarah Minhaj al-Abidin',
      imagePath: '/images/card-kitab.jpg',
      pages: 340,
    });
    expect(book['@type']).toBe('Book');
    expect(book['numberOfPages']).toBe(340);

    const event = buildEventJsonLd({
      name: 'Workshop Pegon',
      startDate: '2026-12-24',
      locationName: 'Jombang',
      description: 'Pelatihan transkripsi',
    });
    expect(event['@type']).toBe('Event');
  });
});
