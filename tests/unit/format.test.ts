import { describe, expect, it } from 'vitest';
import { buildCanonicalUrl, formatRupiah, slugify } from '@/lib/format';

describe('Format helpers', () => {
  it('formats Indonesian Rupiah cleanly', () => {
    expect(formatRupiah(285000)).toContain('285.000');
  });

  it('slugifies titles safely', () => {
    expect(slugify('Kasyifatus Saja: Syarah Safinatun Naja!')).toBe(
      'kasyifatus-saja-syarah-safinatun-naja',
    );
  });

  it('builds canonical URLs cleanly', () => {
    expect(buildCanonicalUrl('wacana/kasyifatus-saja')).toBe(
      'https://nahdlatutturats.id/wacana/kasyifatus-saja',
    );
  });
});
