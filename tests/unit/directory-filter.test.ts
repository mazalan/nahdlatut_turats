import { describe, expect, it } from 'vitest';
import { filterUlamaProfiles, ULAMA_PROFILES } from '@/lib/data/seed-content';

describe('Cascading ulama directory filter', () => {
  it('filters by province and regency accurately', () => {
    const jatim = filterUlamaProfiles(ULAMA_PROFILES, { province: 'Jawa Timur' });
    expect(jatim.length).toBeGreaterThanOrEqual(3);
    const jombang = filterUlamaProfiles(ULAMA_PROFILES, {
      province: 'Jawa Timur',
      regency: 'Jombang',
    });
    expect(jombang).toHaveLength(1);
    expect(jombang[0]?.slug).toBe('kh-hasyim-asyari');
  });

  it('filters by scientific field and case-insensitive search query', () => {
    const result = filterUlamaProfiles(ULAMA_PROFILES, { field: 'Tafsir', query: 'nawawi' });
    expect(result).toHaveLength(1);
    expect(result[0]?.slug).toBe('syaikh-nawawi-al-bantani');
  });

  it('returns empty array when no ulama matches criteria', () => {
    const result = filterUlamaProfiles(ULAMA_PROFILES, {
      province: 'Banten',
      district: 'Diwek',
    });
    expect(result).toHaveLength(0);
  });
});
