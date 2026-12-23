import 'server-only';
import { and, count, eq } from 'drizzle-orm';
import { db, isDbPoolBusy } from '@/db';
import { maktabahBooks, maktabahPages } from '@/db/schema';
import { resolveEditionForBook, type EditionCode } from '@/lib/maktabah/editions';
import { fetchAndCacheBookPage } from '@/lib/maktabah/reader-service';

export interface BookHydrationProgress {
  bookId: string;
  slug: string;
  editionCode: EditionCode;
  volumeNumber: number;
  cachedPages: number;
  totalPages: number;
  status: 'idle' | 'hydrating' | 'complete';
  percent: number;
}

const globalForHydrate = globalThis as unknown as {
  ntHydrateInFlight?: Set<string>;
  ntHydrateLastAttempt?: Map<string, number>;
};

const activeJobs = (globalForHydrate.ntHydrateInFlight ??= new Set<string>());
const lastAttemptAt = (globalForHydrate.ntHydrateLastAttempt ??= new Map<string, number>());

// Strict resource budget: at most 1 book hydrates in the background at a time,
// sequentially (1 page per tick) with polite spacing, and immediately yields whenever
// `isDbPoolBusy()` is true so login, `/`, `/kitab`, and active reading NEVER starve!
const MAX_CONCURRENT_BOOKS = 1;
const BATCH_DELAY_MS = 280;
const BUSY_BACKOFF_MS = 1_500;
const MAX_PAGES_PER_RUN = 2000;
const RETRY_COOLDOWN_MS = 1000 * 60 * 2;

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function makeJobKey(slug: string, editionCode: EditionCode, volumeNumber: number): string {
  return `${slug}:${editionCode}:v${volumeNumber}`;
}

export function isBookHydrating(
  slug: string,
  editionCode?: EditionCode,
  volumeNumber = 1,
): boolean {
  const safeVol = Math.max(1, Math.floor(volumeNumber));
  if (editionCode) return activeJobs.has(makeJobKey(slug, editionCode, safeVol));
  for (const key of activeJobs) {
    if (key.startsWith(`${slug}:`) && key.endsWith(`:v${safeVol}`)) return true;
  }
  return false;
}

function isDbConnectionError(err: unknown): boolean {
  const msg = err instanceof Error ? `${err.message} ${String(err.cause ?? '')}` : String(err);
  return /ECONNREFUSED|ETIMEDOUT|timeout exceeded|Connection terminated|ENOTFOUND/i.test(msg);
}

export async function getBookHydrationProgress(
  slug: string,
  editionParam?: string,
  volumeNumber = 1,
): Promise<BookHydrationProgress | null> {
  const [book] = await db
    .select({
      id: maktabahBooks.id,
      slug: maktabahBooks.slug,
      shamelaBookId: maktabahBooks.shamelaBookId,
      turathBookId: maktabahBooks.turathBookId,
      ketabOnlineBookId: maktabahBooks.ketabOnlineBookId,
      defaultEdition: maktabahBooks.defaultEdition,
      totalPages: maktabahBooks.totalPages,
    })
    .from(maktabahBooks)
    .where(eq(maktabahBooks.slug, slug))
    .limit(1);

  if (!book) return null;
  const editionCode = resolveEditionForBook(book, editionParam);
  const safeVol = Math.max(1, Math.floor(volumeNumber));
  const totalPages = Math.max(1, book.totalPages);

  const [countRow] = await db
    .select({ total: count() })
    .from(maktabahPages)
    .where(
      and(
        eq(maktabahPages.bookId, book.id),
        eq(maktabahPages.editionCode, editionCode),
        eq(maktabahPages.volumeNumber, safeVol),
      ),
    );

  const cachedPages = Number(countRow?.total ?? 0);
  const jobKey = makeJobKey(slug, editionCode, safeVol);
  const isRunning = activeJobs.has(jobKey);
  const isComplete = cachedPages >= totalPages;

  return {
    bookId: book.id,
    slug: book.slug,
    editionCode,
    volumeNumber: safeVol,
    cachedPages,
    totalPages,
    status: isComplete ? 'complete' : isRunning ? 'hydrating' : 'idle',
    percent: Math.min(100, Math.round((cachedPages / totalPages) * 100)),
  };
}

/**
 * Low-priority, backpressure-aware background full-book hydrator.
 * - Uses at most 1 DB connection at a time (leaving the rest of the pool free for users).
 * - Immediately pauses when `isDbPoolBusy()` is true.
 * - Immediately aborts if PostgreSQL drops/refuses connections.
 * - Never overwrites curated local tashih pages (`isCuratedLocal = true`).
 */
export async function scheduleBackgroundBookHydration(
  slug: string,
  editionParam?: string,
  volumeNumber = 1,
): Promise<void> {
  if (activeJobs.size >= MAX_CONCURRENT_BOOKS || isDbPoolBusy()) {
    return;
  }

  let acquiredKey: string | null = null;

  try {
    const progress = await getBookHydrationProgress(slug, editionParam, volumeNumber);
    if (!progress || progress.status === 'complete' || progress.status === 'hydrating') {
      return;
    }

    const jobKey = makeJobKey(slug, progress.editionCode, progress.volumeNumber);
    const now = Date.now();
    if ((lastAttemptAt.get(jobKey) ?? 0) + RETRY_COOLDOWN_MS > now) {
      return;
    }
    if (activeJobs.size >= MAX_CONCURRENT_BOOKS) return;

    activeJobs.add(jobKey);
    acquiredKey = jobKey;
    lastAttemptAt.set(jobKey, now);

    const existingRows = await db
      .select({ pageNumber: maktabahPages.pageNumber })
      .from(maktabahPages)
      .where(
        and(
          eq(maktabahPages.bookId, progress.bookId),
          eq(maktabahPages.editionCode, progress.editionCode),
          eq(maktabahPages.volumeNumber, progress.volumeNumber),
        ),
      );

    const existingSet = new Set(existingRows.map((r) => r.pageNumber));
    const missing: number[] = [];
    for (let p = 1; p <= progress.totalPages; p += 1) {
      if (!existingSet.has(p)) {
        missing.push(p);
        if (missing.length >= MAX_PAGES_PER_RUN) break;
      }
    }

    if (missing.length === 0) {
      await db
        .update(maktabahBooks)
        .set({ syncStatus: 'complete', updatedAt: new Date() })
        .where(eq(maktabahBooks.id, progress.bookId));
      return;
    }

    await db
      .update(maktabahBooks)
      .set({ syncStatus: 'syncing', updatedAt: new Date() })
      .where(eq(maktabahBooks.id, progress.bookId));

    let newlySaved = 0;
    let consecutiveEmpty = 0;
    let busyWaits = 0;
    let dbFailed = false;

    for (const pageNum of missing) {
      // Backpressure: yield immediately whenever real users need DB connections.
      while (isDbPoolBusy()) {
        busyWaits += 1;
        if (busyWaits >= 10) {
          // Pool stayed saturated — stop gracefully and retry on next visit.
          return;
        }
        await sleep(BUSY_BACKOFF_MS);
      }
      busyWaits = 0;

      try {
        const saved = await fetchAndCacheBookPage(
          slug,
          pageNum,
          progress.volumeNumber,
          progress.editionCode,
        );
        if (saved) {
          newlySaved += 1;
          consecutiveEmpty = 0;
        } else {
          consecutiveEmpty += 1;
          if (consecutiveEmpty >= 8) break;
        }
      } catch (err: unknown) {
        if (isDbConnectionError(err)) {
          dbFailed = true;
          console.warn('[auto-hydrate] DB unavailable, stopping cleanly.');
          break;
        }
        consecutiveEmpty += 1;
        if (consecutiveEmpty >= 8) break;
      }

      await sleep(BATCH_DELAY_MS);
    }

    if (dbFailed || isDbPoolBusy()) return;

    const totalNow = existingSet.size + newlySaved;
    const isNowComplete = totalNow >= progress.totalPages;

    await db
      .update(maktabahBooks)
      .set({
        syncStatus: isNowComplete ? 'complete' : 'partial',
        updatedAt: new Date(),
      })
      .where(eq(maktabahBooks.id, progress.bookId));
  } catch (err: unknown) {
    console.warn('[auto-hydrate] failed:', err instanceof Error ? err.message : String(err));
  } finally {
    if (acquiredKey) activeJobs.delete(acquiredKey);
  }
}
