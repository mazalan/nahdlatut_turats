import type { UpstreamBookDiscovery } from '@/lib/maktabah/mcp-client';

/**
 * Data a public reader submits when opening a not-yet-local book from the
 * federated catalog. Every field is client-controlled and therefore untrusted.
 */
export interface ImportCandidate {
  titleAr: string;
  authorNameAr: string;
  shamelaBookId?: number | null;
  turathBookId?: number | null;
  shamelaCategoryId?: number | null;
  totalPages?: number;
}

/** Canonical book metadata confirmed against the upstream source. */
export interface VerifiedImport {
  titleAr: string;
  authorNameAr: string;
  shamelaBookId: number | null;
  turathBookId: number | null;
  shamelaCategoryId: number | null;
  totalPages: number | null;
}

export interface ImportUpstreamLookups {
  discoverTurath: (query: string) => Promise<UpstreamBookDiscovery[]>;
  searchShamela: (query: string) => Promise<UpstreamBookDiscovery[]>;
  /** Title of a Turath book by ID (`get_book` meta.name), or null if it does not exist. */
  getTurathTitle: (turathBookId: number) => Promise<string | null>;
}

const UNKNOWN_AUTHOR_AR = 'مؤلف غير محدد';

/**
 * Re-derives import metadata from Turath/Shamela instead of trusting the client.
 *
 * - Each submitted upstream ID is verified independently by finding that exact ID
 *   in an upstream title search. An ID that cannot be verified is dropped, so a
 *   real ID can never carry a forged companion ID (the reader prefers Shamela).
 * - Title, author, page count and category come from the verified upstream hit.
 * - A Turath ID missing from the search is still accepted when `get_book` confirms
 *   it exists; its title then comes from Turath, and the author falls back to the
 *   submitted name (length-limited by the route schema, rendered escaped).
 *
 * Returns null when no submitted ID can be verified.
 */
export async function verifyImportAgainstUpstream(
  candidate: ImportCandidate,
  lookups: ImportUpstreamLookups,
): Promise<VerifiedImport | null> {
  const wantedTurath = candidate.turathBookId ?? null;
  const wantedShamela = candidate.shamelaBookId ?? null;
  if (!wantedTurath && !wantedShamela) return null;

  const query = candidate.titleAr.trim();
  const [turathHits, shamelaHits] = await Promise.all([
    wantedTurath ? lookups.discoverTurath(query) : Promise.resolve([]),
    wantedShamela ? lookups.searchShamela(query) : Promise.resolve([]),
  ]);

  const turathMatch = wantedTurath
    ? turathHits.find((hit) => hit.turathBookId === wantedTurath)
    : undefined;
  const shamelaMatch = wantedShamela
    ? shamelaHits.find((hit) => hit.shamelaBookId === wantedShamela)
    : undefined;

  const primary = turathMatch ?? shamelaMatch;
  if (primary) {
    return {
      titleAr: primary.titleAr,
      authorNameAr: primary.authorNameAr,
      shamelaBookId: shamelaMatch ? wantedShamela : null,
      turathBookId: turathMatch ? wantedTurath : null,
      shamelaCategoryId:
        primary.shamelaCategoryId ??
        turathMatch?.shamelaCategoryId ??
        shamelaMatch?.shamelaCategoryId ??
        null,
      totalPages: turathMatch?.totalPages ?? shamelaMatch?.totalPages ?? null,
    };
  }

  if (wantedTurath) {
    const upstreamTitle = (await lookups.getTurathTitle(wantedTurath))?.trim();
    if (upstreamTitle) {
      return {
        titleAr: upstreamTitle,
        authorNameAr: candidate.authorNameAr.trim() || UNKNOWN_AUTHOR_AR,
        shamelaBookId: null,
        turathBookId: wantedTurath,
        shamelaCategoryId: null,
        totalPages: null,
      };
    }
  }

  return null;
}
