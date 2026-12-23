import 'server-only';
import { and, count, eq } from 'drizzle-orm';
import { db } from '@/db';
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

const BATCH_SIZE = 4;
const BATCH_DELAY_MS = 140;
const MAX_PAGES_PER_RUN = 2000; // Download entire book quietly in background (re-triggers if >2000 pages).
const RETRY_COOLDOWN_MS = 1000 * 60 * 2; // 2m cooldown before re-attempting incomplete book

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function makeJobKey(slug: string, editionCode: EditionCode, volumeNumber: number): string {
  return `${slug}:${editionCode}:v${volumeNumber}`;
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
 * Non-blocking background full-book hydrator. Designed to run inside Next.js `after()`
 * whenever a user opens a book so TTFB and reading stay silky fast while missing pages
 * quietly download into PostgreSQL in polite batches of 3.
 * Never overwrites curated local tashih pages (`isCuratedLocal = true`).
 */
export async function scheduleBackgroundBookHydration(
  slug: string,
  editionParam?: string,
  volumeNumber = 1,
): Promise<void> {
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

    activeJobs.add(jobKey);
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

    for (let i = 0; i < missing.length; i += BATCH_SIZE) {
      const batch = missing.slice(i, i + BATCH_SIZE);
      const fetched = await Promise.all(
        batch.map((p) =>
          fetchAndCacheBookPage(slug, p, progress.volumeNumber, progress.editionCode).catch(
            () => null,
          ),
        ),
      );
      const okCount = fetched.filter(Boolean).length;
      newlySaved += okCount;
      if (okCount === 0) {
        consecutiveEmpty += 1;
        if (consecutiveEmpty >= 6) break; // Stop gently if upstream is throttling/down.
      } else {
        consecutiveEmpty = 0;
      }
      await sleep(BATCH_DELAY_MS);
    }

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
    const safeVol = Math.max(1, Math.floor(volumeNumber));
    for (const key of activeJobs) {
      if (key.startsWith(`${slug}:`) && key.endsWith(`:v${safeVol}`)) {
        activeJobs.delete(key);
      }
    }
  }
}
