import { normalizeArabicSearch } from '@/lib/arabic';
import type { CoverTheme } from '@/lib/maktabah/categories';
import type { UpstreamBookDiscovery } from '@/lib/maktabah/mcp-client';

export interface UnifiedDiscoveryItem {
  key: string;
  source: 'local' | 'archive';
  slug: string | null;
  shamelaBookId: number | null;
  turathBookId: number | null;
  shamelaCategoryId: number | null;
  categoryNameId: string;
  coverTheme: CoverTheme;
  titleAr: string;
  titleLatin: string;
  authorNameAr: string;
  authorNameLatin: string;
  totalPages: number;
}

export interface LocalBookIdentity {
  slug: string;
  shamelaBookId: number | null;
  turathBookId?: number | null;
  titleAr: string;
  titleLatin: string;
  authorNameAr: string;
  authorNameLatin: string;
  categoryNameId: string;
  coverTheme: CoverTheme;
  totalPages: number;
}

function buildDedupFingerprint(titleAr: string, authorNameAr: string): string {
  return `${normalizeArabicSearch(titleAr)}::${normalizeArabicSearch(authorNameAr)}`;
}

/**
 * Pure deduplicator unifying local PostgreSQL books with Shamela & Turath discovery items.
 * Prefers local records first, merges matching Shamela/Turath IDs when titles & authors match.
 */
export function deduplicateDiscoveredBooks(
  localBooks: readonly LocalBookIdentity[],
  upstreamBooks: readonly UpstreamBookDiscovery[],
  resolveCategory: (shamelaCatId: number | null) => { nameId: string; coverTheme: CoverTheme },
): UnifiedDiscoveryItem[] {
  const results: UnifiedDiscoveryItem[] = [];
  const byShamelaId = new Map<number, number>();
  const byTurathId = new Map<number, number>();
  const byFingerprint = new Map<string, number>();

  for (const local of localBooks) {
    const idx = results.length;
    results.push({
      key: `local-${local.slug}`,
      source: 'local',
      slug: local.slug,
      shamelaBookId: local.shamelaBookId,
      turathBookId: local.turathBookId ?? null,
      shamelaCategoryId: null,
      categoryNameId: local.categoryNameId,
      coverTheme: local.coverTheme,
      titleAr: local.titleAr,
      titleLatin: local.titleLatin,
      authorNameAr: local.authorNameAr,
      authorNameLatin: local.authorNameLatin,
      totalPages: local.totalPages,
    });
    if (local.shamelaBookId) byShamelaId.set(local.shamelaBookId, idx);
    if (local.turathBookId) byTurathId.set(local.turathBookId, idx);
    byFingerprint.set(buildDedupFingerprint(local.titleAr, local.authorNameAr), idx);
  }

  for (const ext of upstreamBooks) {
    const existingIdx =
      (ext.shamelaBookId ? byShamelaId.get(ext.shamelaBookId) : undefined) ??
      (ext.turathBookId ? byTurathId.get(ext.turathBookId) : undefined) ??
      byFingerprint.get(buildDedupFingerprint(ext.titleAr, ext.authorNameAr));

    if (existingIdx !== undefined) {
      const existing = results[existingIdx];
      if (existing) {
        if (!existing.shamelaBookId && ext.shamelaBookId) {
          existing.shamelaBookId = ext.shamelaBookId;
          byShamelaId.set(ext.shamelaBookId, existingIdx);
        }
        if (!existing.turathBookId && ext.turathBookId) {
          existing.turathBookId = ext.turathBookId;
          byTurathId.set(ext.turathBookId, existingIdx);
        }
        if (ext.totalPages && ext.totalPages > existing.totalPages) {
          existing.totalPages = ext.totalPages;
        }
      }
      continue;
    }

    const catMeta = resolveCategory(ext.shamelaCategoryId);
    const idx = results.length;
    results.push({
      key: `${ext.provider}-${ext.shamelaBookId ?? ext.turathBookId ?? idx}`,
      source: 'archive',
      slug: null,
      shamelaBookId: ext.shamelaBookId,
      turathBookId: ext.turathBookId,
      shamelaCategoryId: ext.shamelaCategoryId,
      categoryNameId: catMeta.nameId,
      coverTheme: catMeta.coverTheme,
      titleAr: ext.titleAr,
      titleLatin: ext.titleAr,
      authorNameAr: ext.authorNameAr,
      authorNameLatin: ext.authorNameAr,
      totalPages: ext.totalPages ?? 1,
    });

    if (ext.shamelaBookId) byShamelaId.set(ext.shamelaBookId, idx);
    if (ext.turathBookId) byTurathId.set(ext.turathBookId, idx);
    byFingerprint.set(buildDedupFingerprint(ext.titleAr, ext.authorNameAr), idx);
  }

  return results;
}
