/**
 * Polite catalog merger for Edition 3 (`cet3` / KetabOnline) using `ketab-online-sdk`.
 * Attaches `ketab_online_book_id` to matching canonical books (by normalized Arabic title)
 * OR inserts brand-new books under `default_edition = 'cet3'` so editions can be compared
 * for takhrij without duplicating titles or leaking upstream brand names in the UI.
 *
 * Usage:
 *   bun run maktabah:sync-cet3 -- --pages=5 --limit=50
 *   bun run maktabah:sync-cet3 -- --all --delay=250
 */
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { getBooks, stripHtmlTags } from 'ketab-online-sdk';
import { Pool } from 'pg';
import * as schema from '../src/db/schema';
import { normalizeArabicSearch } from '../src/lib/arabic';

function parseNumFlag(prefix: string, fallback: number): number {
  const hit = process.argv.find((a) => a.startsWith(prefix));
  if (!hit) return fallback;
  const n = Number(hit.slice(prefix.length));
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

const ALL_MODE = process.argv.includes('--all');
const MAX_PAGES = ALL_MODE ? 500 : parseNumFlag('--pages=', 5);
const LIMIT = Math.min(100, parseNumFlag('--limit=', 50));
const DELAY_MS = Math.max(150, parseNumFlag('--delay=', 250));

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL belum diatur di .env');

  const pool = new Pool({ connectionString });
  const db = drizzle(pool, { schema });

  try {
    const existingBooks = await db
      .select({
        id: schema.maktabahBooks.id,
        arabicNormalized: schema.maktabahBooks.arabicNormalized,
        ketabOnlineBookId: schema.maktabahBooks.ketabOnlineBookId,
      })
      .from(schema.maktabahBooks);

    const byNormTitle = new Map<string, string>();
    const existingCet3Ids = new Set<number>();

    for (const row of existingBooks) {
      if (row.arabicNormalized && !byNormTitle.has(row.arabicNormalized)) {
        byNormTitle.set(row.arabicNormalized, row.id);
      }
      if (row.ketabOnlineBookId) {
        existingCet3Ids.add(row.ketabOnlineBookId);
      }
    }

    const fallbackCat = await db
      .select({ id: schema.maktabahCategories.id })
      .from(schema.maktabahCategories)
      .limit(1);
    const defaultCategoryId = fallbackCat[0]?.id;
    if (!defaultCategoryId) throw new Error('Jalankan sync katalog kategori terlebih dahulu.');

    let linkedCount = 0;
    let insertedCount = 0;
    let emptyStreak = 0;

    console.log(
      `[cet3-sync] Mulai sinkronisasi Cetakan 3 | pages=${MAX_PAGES} | limit=${LIMIT} | delay=${DELAY_MS}ms`,
    );

    for (let page = 1; page <= MAX_PAGES; page += 1) {
      let rows: Awaited<ReturnType<typeof getBooks>> = [];
      try {
        rows = await getBooks({ page, limit: LIMIT });
      } catch (err: unknown) {
        console.warn(`[cet3-sync] gagal page=${page}:`, err instanceof Error ? err.message : err);
        emptyStreak += 1;
        if (emptyStreak >= 3) break;
        await sleep(DELAY_MS * 3);
        continue;
      }

      if (!Array.isArray(rows) || rows.length === 0) {
        emptyStreak += 1;
        if (emptyStreak >= 2) break;
        continue;
      }
      emptyStreak = 0;

      for (const b of rows) {
        if (typeof b.id !== 'number' || existingCet3Ids.has(b.id)) continue;
        const cleanTitle = stripHtmlTags(b.title ?? '').replace(/\s+/g, ' ').trim();
        if (!cleanTitle) continue;
        const normTitle = normalizeArabicSearch(cleanTitle);
        const matchedBookId = byNormTitle.get(normTitle);

        if (matchedBookId) {
          await db
            .update(schema.maktabahBooks)
            .set({ ketabOnlineBookId: b.id, updatedAt: new Date() })
            .where(eq(schema.maktabahBooks.id, matchedBookId));
          existingCet3Ids.add(b.id);
          linkedCount += 1;
        } else {
          const authorName = b.authors?.[0]?.name?.trim() || 'مؤلف غير محدد';
          await db
            .insert(schema.maktabahBooks)
            .values({
              id: `book-${randomUUID()}`,
              slug: `kitab-c3-${b.id}`,
              ketabOnlineBookId: b.id,
              defaultEdition: 'cet3',
              categoryId: defaultCategoryId,
              titleAr: cleanTitle,
              titleLatin: cleanTitle,
              arabicNormalized: normTitle,
              authorNameAr: authorName,
              authorNameLatin: authorName,
              bookInfoAr: b.info?.trim() || null,
              totalPages: Math.max(1, Number(b.pages_count ?? 1) || 1),
              totalVolumes: Math.max(1, Number(b.parts_count ?? 1) || 1),
              syncStatus: 'partial',
              isPublished: true,
            })
            .onConflictDoNothing();
          existingCet3Ids.add(b.id);
          byNormTitle.set(normTitle, `kitab-c3-${b.id}`);
          insertedCount += 1;
        }
      }

      if (page % 5 === 0 || page === 1) {
        console.log(
          `  · page ${page}/${MAX_PAGES} | tertaut=${linkedCount} | kitab baru=${insertedCount}`,
        );
      }
      await sleep(DELAY_MS);
    }

    console.log(
      `[cet3-sync selesai] Ditautkan ke kitab eksisting (Cet. 3): ${linkedCount} | Kitab baru: ${insertedCount}`,
    );
  } finally {
    await pool.end();
  }
}

void main();
