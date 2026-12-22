/**
 * Polite, strict Arabic-only catalog merger for Edition 3 (`cet3` / KetabOnline).
 * Filters out non-Arabic Quran translations & authorless entries, maps real Arabic
 * categories to the 40 local `maktabah_categories`, and links matching canonical
 * titles as multi-edition books (`ketab_online_book_id`).
 *
 * Usage:
 *   bun run maktabah:sync-cet3 -- --pages=5 --limit=50
 *   bun run maktabah:sync-cet3 -- --start-page=6 --pages=15 --limit=50
 *   bun run maktabah:sync-cet3 -- --all --delay=250
 */
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { getBooks, stripHtmlTags } from 'ketab-online-sdk';
import { Pool } from 'pg';
import * as schema from '../src/db/schema';
import { normalizeArabicSearch } from '../src/lib/arabic';
import { isValidArabicCet3Book, mapCet3CategoryToLocalId } from '../src/lib/maktabah/cet3-filter';

function parseNumFlag(prefix: string, fallback: number): number {
  const hit = process.argv.find((a) => a.startsWith(prefix));
  if (!hit) return fallback;
  const n = Number(hit.slice(prefix.length));
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

const ALL_MODE = process.argv.includes('--all');
const START_PAGE = parseNumFlag('--start-page=', 1);
const PAGES_TO_RUN = ALL_MODE ? 500 : parseNumFlag('--pages=', 5);
const END_PAGE = START_PAGE + PAGES_TO_RUN - 1;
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
    const [existingBooks, validCats] = await Promise.all([
      db
        .select({
          id: schema.maktabahBooks.id,
          arabicNormalized: schema.maktabahBooks.arabicNormalized,
          ketabOnlineBookId: schema.maktabahBooks.ketabOnlineBookId,
        })
        .from(schema.maktabahBooks),
      db.select({ id: schema.maktabahCategories.id }).from(schema.maktabahCategories),
    ]);

    const validCatIds = new Set(validCats.map((c) => c.id));
    const fallbackCatId = validCatIds.has('mcat-39') ? 'mcat-39' : (validCats[0]?.id ?? 'mcat-39');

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

    let linkedCount = 0;
    let insertedCount = 0;
    let skippedNonArabic = 0;
    let emptyStreak = 0;

    console.log(
      `[cet3-sync] Arabic-only | pages=${START_PAGE}..${END_PAGE} | limit=${LIMIT} | delay=${DELAY_MS}ms`,
    );

    for (let page = START_PAGE; page <= END_PAGE; page += 1) {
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
        const authorName = (b.authors?.[0]?.name ?? '').trim();
        const catNames = Array.isArray(b.categories)
          ? b.categories.map((c) => (c.name ?? '').trim()).filter(Boolean)
          : [];

        if (
          !isValidArabicCet3Book({
            lang: b.lang,
            title: cleanTitle,
            authorName,
            categoryNames: catNames,
          })
        ) {
          skippedNonArabic += 1;
          continue;
        }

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
          const mappedCat = mapCet3CategoryToLocalId(catNames, cleanTitle, fallbackCatId);
          const categoryId = validCatIds.has(mappedCat) ? mappedCat : fallbackCatId;

          await db
            .insert(schema.maktabahBooks)
            .values({
              id: `book-${randomUUID()}`,
              slug: `kitab-c3-${b.id}`,
              ketabOnlineBookId: b.id,
              defaultEdition: 'cet3',
              categoryId,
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

      if (page % 5 === 0 || page === START_PAGE) {
        console.log(
          `  · page ${page}/${END_PAGE} | tertaut=${linkedCount} | baru=${insertedCount} | disaring=${skippedNonArabic}`,
        );
      }
      await sleep(DELAY_MS);
    }

    console.log(
      `[cet3-sync selesai] Tertaut (Cet. 3): ${linkedCount} | Baru (Arab murni): ${insertedCount} | Disaring (terjemahan/non-Arab): ${skippedNonArabic}`,
    );
  } finally {
    await pool.end();
  }
}

void main();
