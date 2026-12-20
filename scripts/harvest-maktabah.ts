/**
 * Polite, resumable background harvester for Maktabah Kitab Online.
 * Processes queued rows in `maktabah_sync_jobs` OR harvests a specific book
 * in small throttled batches via `shamela_open_many` (max 6 pages/request),
 * storing permanently in local PostgreSQL WITHOUT overwriting `isCuratedLocal = true`.
 *
 * Usage:
 *   bun run maktabah:harvest                         # Process queued jobs in DB
 *   bun run maktabah:harvest --book=kasyifatus-saja --from=1 --to=40
 */
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { and, eq } from 'drizzle-orm';
import * as schema from '../src/db/schema';
import { normalizeArabicSearch } from '../src/lib/arabic';
import { parseMatanAndSyarah } from '../src/lib/maktabah/parser';

const SHAMELA_MCP_URL = process.env.SHAMELA_MCP_URL ?? 'https://mcp.shamela.ws';
const BATCH_SIZE = 6;
const DELAY_MS = 1200;

function parseArg(prefix: string): string | null {
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

interface BatchSource {
  book_id?: number;
  page_id?: number;
  text?: string;
  citation?: { markdown?: string };
}

async function fetchBatch(shamelaBookId: number, pageIds: number[]): Promise<BatchSource[]> {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await fetch(SHAMELA_MCP_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          'User-Agent': 'NahdlatutTurats-Harvester/1.0',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: Date.now(),
          method: 'tools/call',
          params: {
            name: 'shamela_open_many',
            arguments: {
              pages: pageIds.map((page_id) => ({ book_id: shamelaBookId, page_id, field: 'body' })),
              context: 0,
              max_total_chars: 60_000,
            },
          },
        }),
        signal: AbortSignal.timeout(20_000),
      });

      if (res.status === 429 || res.status >= 500) {
        const waitMs = 2000 * 2 ** (attempt - 1);
        console.warn(`[harvest] HTTP ${res.status}, backoff ${waitMs}ms...`);
        await sleep(waitMs);
        continue;
      }

      if (!res.ok) return [];
      const text = await res.text();
      const jsonLine = text.startsWith('data:')
        ? (text
            .split('\n')
            .find((l) => l.startsWith('data:'))
            ?.slice(5)
            .trim() ?? '')
        : text;
      if (!jsonLine) return [];
      const rpc = JSON.parse(jsonLine) as {
        result?: {
          structuredContent?: { sources?: BatchSource[] };
          content?: { type: string; text?: string }[];
        };
      };
      if (rpc.result?.structuredContent?.sources) {
        return rpc.result.structuredContent.sources;
      }
      const txt = rpc.result?.content?.find((c) => c.type === 'text' && c.text)?.text;
      if (!txt) return [];
      const parsed = JSON.parse(txt) as { sources?: BatchSource[] };
      return Array.isArray(parsed.sources) ? parsed.sources : [];
    } catch {
      await sleep(1500 * attempt);
    }
  }
  return [];
}

async function harvestBookRange(
  db: ReturnType<typeof drizzle<typeof schema>>,
  book: { id: string; slug: string; shamelaBookId: number; totalPages: number },
  fromPage: number,
  toPage: number,
  jobId?: string,
): Promise<number> {
  let savedCount = 0;

  for (let start = fromPage; start <= toPage; start += BATCH_SIZE) {
    const batchIds: number[] = [];
    for (let p = start; p < start + BATCH_SIZE && p <= toPage; p += 1) {
      batchIds.push(p);
    }

    const sources = await fetchBatch(book.shamelaBookId, batchIds);
    for (const src of sources) {
      if (typeof src.page_id !== 'number' || !src.text) continue;
      const parsed = parseMatanAndSyarah(src.text);
      await db
        .insert(schema.maktabahPages)
        .values({
          id: `mpage-${randomUUID()}`,
          bookId: book.id,
          volumeNumber: 1,
          pageNumber: src.page_id,
          shamelaPageId: String(src.page_id),
          bodyRawAr: src.text,
          matanAr: parsed.matanAr,
          syarahAr: parsed.syarahAr,
          footnotesAr: null,
          bodyNormalizedAr: normalizeArabicSearch(src.text),
          citationMarkdown: src.citation?.markdown ?? null,
          isCuratedLocal: false,
        })
        .onConflictDoNothing();
      savedCount += 1;
    }

    console.log(`  · ${book.slug}: batch ${batchIds[0]}..${batchIds[batchIds.length - 1]} (${sources.length} hlm)`);

    if (jobId) {
      await db
        .update(schema.maktabahSyncJobs)
        .set({ syncedPages: Math.min(toPage, start + BATCH_SIZE - 1), updatedAt: new Date() })
        .where(eq(schema.maktabahSyncJobs.id, jobId));
    }

    await sleep(DELAY_MS);
  }

  return savedCount;
}

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL belum diatur di .env');
  }

  const pool = new Pool({ connectionString });
  const db = drizzle(pool, { schema });

  try {
    const slugArg = parseArg('--book=');
    const fromArg = Math.max(1, Number(parseArg('--from=') ?? 1) || 1);
    const toArg = Number(parseArg('--to=') ?? 0) || 0;

    if (slugArg) {
      const [book] = await db
        .select()
        .from(schema.maktabahBooks)
        .where(eq(schema.maktabahBooks.slug, slugArg))
        .limit(1);

      if (!book || !book.shamelaBookId) {
        throw new Error(`Kitab "${slugArg}" tidak ditemukan atau tidak memiliki shamelaBookId.`);
      }

      const endPage = toArg > 0 ? Math.min(toArg, book.totalPages) : book.totalPages;
      console.log(`[harvest] Memulai ${book.slug} (hlm ${fromArg}..${endPage})`);
      const saved = await harvestBookRange(
        db,
        { id: book.id, slug: book.slug, shamelaBookId: book.shamelaBookId, totalPages: book.totalPages },
        fromArg,
        endPage,
      );
      if (endPage >= book.totalPages && fromArg === 1) {
        await db
          .update(schema.maktabahBooks)
          .set({ syncStatus: 'complete', updatedAt: new Date() })
          .where(eq(schema.maktabahBooks.id, book.id));
      }
      console.log(`[selesai] ${saved} halaman diproses.`);
      return;
    }

    // Otherwise process queued jobs from `maktabah_sync_jobs`.
    const jobs = await db
      .select()
      .from(schema.maktabahSyncJobs)
      .where(eq(schema.maktabahSyncJobs.status, 'queued'))
      .limit(5);

    if (jobs.length === 0) {
      console.log('[harvest] Tidak ada antrean job di maktabah_sync_jobs.');
      return;
    }

    for (const job of jobs) {
      const [book] = await db
        .select()
        .from(schema.maktabahBooks)
        .where(eq(schema.maktabahBooks.id, job.bookId))
        .limit(1);

      if (!book || !book.shamelaBookId) {
        await db
          .update(schema.maktabahSyncJobs)
          .set({ status: 'failed', lastError: 'shamelaBookId tidak tersedia', updatedAt: new Date() })
          .where(eq(schema.maktabahSyncJobs.id, job.id));
        continue;
      }

      await db
        .update(schema.maktabahSyncJobs)
        .set({ status: 'running', updatedAt: new Date() })
        .where(and(eq(schema.maktabahSyncJobs.id, job.id)));

      const resumeFrom = Math.max(1, job.syncedPages + 1);
      const total = Math.max(book.totalPages, job.totalPages);

      try {
        await harvestBookRange(
          db,
          { id: book.id, slug: book.slug, shamelaBookId: book.shamelaBookId, totalPages: total },
          resumeFrom,
          total,
          job.id,
        );
        await db
          .update(schema.maktabahSyncJobs)
          .set({ status: 'done', syncedPages: total, updatedAt: new Date() })
          .where(eq(schema.maktabahSyncJobs.id, job.id));
        await db
          .update(schema.maktabahBooks)
          .set({ syncStatus: 'complete', updatedAt: new Date() })
          .where(eq(schema.maktabahBooks.id, book.id));
      } catch (err: unknown) {
        await db
          .update(schema.maktabahSyncJobs)
          .set({
            status: 'failed',
            lastError: err instanceof Error ? err.message : 'Gagal saat harvesting',
            updatedAt: new Date(),
          })
          .where(eq(schema.maktabahSyncJobs.id, job.id));
      }
    }
  } finally {
    await pool.end();
  }
}

void main().catch((err: unknown) => {
  console.error('[harvest] gagal:', err);
  process.exit(1);
});
