import { describe, expect, it, vi } from 'vitest';
import {
  verifyImportAgainstUpstream,
  type ImportUpstreamLookups,
} from '@/lib/maktabah/import-verification';
import type { UpstreamBookDiscovery } from '@/lib/maktabah/mcp-client';

const turathHit: UpstreamBookDiscovery = {
  provider: 'turath',
  shamelaBookId: null,
  turathBookId: 1001,
  shamelaCategoryId: 11,
  titleAr: 'الأم',
  authorNameAr: 'الشافعي',
  totalPages: 820,
};

const shamelaHit: UpstreamBookDiscovery = {
  provider: 'shamela',
  shamelaBookId: 2002,
  turathBookId: null,
  shamelaCategoryId: 12,
  titleAr: 'الأم',
  authorNameAr: 'محمد بن إدريس الشافعي',
  totalPages: 830,
};

function lookups(overrides: Partial<ImportUpstreamLookups> = {}): ImportUpstreamLookups {
  return {
    discoverTurath: vi.fn(async () => [turathHit]),
    searchShamela: vi.fn(async () => [shamelaHit]),
    getTurathTitle: vi.fn(async () => null),
    ...overrides,
  };
}

describe('verifyImportAgainstUpstream', () => {
  it('replaces client-supplied metadata with the verified upstream record', async () => {
    const result = await verifyImportAgainstUpstream(
      {
        titleAr: 'الأم',
        authorNameAr: '<script>alert(1)</script>',
        turathBookId: 1001,
        shamelaCategoryId: 40,
        totalPages: 50_000,
      },
      lookups(),
    );

    expect(result).toEqual({
      titleAr: 'الأم',
      authorNameAr: 'الشافعي',
      shamelaBookId: null,
      turathBookId: 1001,
      shamelaCategoryId: 11,
      totalPages: 820,
    });
  });

  it('keeps both IDs when each is verified, preferring Turath metadata', async () => {
    const result = await verifyImportAgainstUpstream(
      { titleAr: 'الأم', authorNameAr: 'x', turathBookId: 1001, shamelaBookId: 2002 },
      lookups(),
    );

    expect(result?.turathBookId).toBe(1001);
    expect(result?.shamelaBookId).toBe(2002);
    expect(result?.authorNameAr).toBe('الشافعي');
    expect(result?.totalPages).toBe(820);
  });

  it('drops a forged companion Shamela ID attached to a real Turath ID', async () => {
    const result = await verifyImportAgainstUpstream(
      { titleAr: 'الأم', authorNameAr: 'x', turathBookId: 1001, shamelaBookId: 9999 },
      lookups(),
    );

    expect(result?.turathBookId).toBe(1001);
    expect(result?.shamelaBookId).toBeNull();
  });

  it('rejects an ID that the upstream search does not return', async () => {
    const result = await verifyImportAgainstUpstream(
      { titleAr: 'عنوان مزور', authorNameAr: 'x', shamelaBookId: 9999 },
      lookups(),
    );

    expect(result).toBeNull();
  });

  it('falls back to Turath get_book when the search misses an existing book', async () => {
    const result = await verifyImportAgainstUpstream(
      { titleAr: 'عنوان آخر', authorNameAr: 'مؤلف', turathBookId: 3003 },
      lookups({
        discoverTurath: vi.fn(async () => []),
        getTurathTitle: vi.fn(async () => 'العنوان الصحيح'),
      }),
    );

    expect(result).toEqual({
      titleAr: 'العنوان الصحيح',
      authorNameAr: 'مؤلف',
      shamelaBookId: null,
      turathBookId: 3003,
      shamelaCategoryId: null,
      totalPages: null,
    });
  });

  it('returns null without any upstream ID and performs no lookups', async () => {
    const deps = lookups();
    const result = await verifyImportAgainstUpstream({ titleAr: 'الأم', authorNameAr: 'x' }, deps);

    expect(result).toBeNull();
    expect(deps.discoverTurath).not.toHaveBeenCalled();
    expect(deps.searchShamela).not.toHaveBeenCalled();
  });
});
