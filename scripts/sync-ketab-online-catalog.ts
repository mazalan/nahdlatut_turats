/**
 * Zero-hassle, auto-checkpointed Arabic catalog sync for Edition 3 (`cet3` / KetabOnline).
 * You NEVER need to memorize page numbers:
 *   - Remembers the last completed page automatically in `.cache/ketab-online-checkpoint.json`.
 *   - Filters out non-Arabic Quran translations & authorless entries automatically.
 *   - Maps real Arabic categories into the 40 local `maktabah_categories`.
 *   - Saves progress cleanly on Ctrl+C (`SIGINT`) and retries transient hiccups.
 *
 * Usage:
 *   bun run maktabah:sync-cet3              # Auto-resumes & runs next 25 pages (~1,250 books)
 *   bun run maktabah:sync-cet3 -- --all     # Runs non-stop until the entire catalog finishes
 *   bun run maktabah:sync-cet3 -- --reset   # Clears checkpoint and restarts from page 1
 */
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { getBooks, stripHtmlTags } from 'ketab-online-sdk';
import { Pool } from 'pg';
import * as schema from '../src/db/schema';
import { normalizeArabicSearch } from '../src/lib/arabic';
import { isValidArabicCet3Book, mapCet3CategoryToLocalId } from '../src/lib/maktabah/cet3-filter';

interface Cet3Checkpoint {
  lastCompletedPage: number;
  totalLinked: number;
  totalInserted: number;
  totalFiltered: number;
  updatedAt: string;
}

const CHECKPOINT_DIR = join(process.cwd(), '.cache');
const CHECKPOINT_FILE = join(CHECKPOINT_DIR, 'ketab-online-checkpoint.json');

function loadCheckpoint(): Cet3Checkpoint {
  if (!existsSync(CHECKPOINT_FILE)) {
    return {
      lastCompletedPage: 0,
      totalLinked: 0,
      totalInserted: 0,
      totalFiltered: 0,
      updatedAt: new Date().toISOString(),
    };
  }
  try {
    return JSON.parse(readFileSync(CHECKPOINT_FILE, 'utf8')) as Cet3Checkpoint;
  } catch {
    return {
      lastCompletedPage: 0,
      totalLinked: 0,
      totalInserted: 0,
      totalFiltered: 0,
      updatedAt: new Date().toISOString(),
    };
  }
}

function saveCheckpoint(cp: Cet3Checkpoint): void {
  if (!existsSync(CHECKPOINT_DIR)) {
    mkdirSync(CHECKPOINT_DIR, { recursive: true });
  }
  cp.updatedAt = new Date().toISOString();
  writeFileSync(CHECKPOINT_FILE, JSON.stringify(cp, null, 2), 'utf8');
}

function parseNumFlag(prefix: string, fallback: number): number | null {
  const hit = process.argv.find((a) => a.startsWith(prefix));
  if (!hit) return null;
  const n = Number(hit.slice(prefix.length));
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

const RESET = process.argv.includes('--reset');
const ALL_MODE = process.argv.includes('--all');
const EXPLICIT_START = parseNumFlag('--start-page=', 1);
const PAGES_BATCH = ALL_MODE ? 1000 : (parseNumFlag('--pages=', 25) ?? 25);
const LIMIT = Math.min(100, parseNumFlag('--limit=', 50) ?? 50);
const DELAY_MS = Math.max(150, parseNumFlag('--delay=', 220) ?? 220);

function stripNullBytes(raw: string): string {
  return raw.replace(/\u0000/g, '').replace(/\r\n/g, '\n').trim();
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL belum diatur di .env');

  const cp: Cet3Checkpoint = RESET
    ? {
        lastCompletedPage: 0,
        totalLinked: 0,
        totalInserted: 0,
        totalFiltered: 0,
        updatedAt: new Date().toISOString(),
      }
    : loadCheckpoint();

  if (RESET) saveCheckpoint(cp);

  const startPage = EXPLICIT_START ?? cp.lastCompletedPage + 1;
  const endPage = startPage + PAGES_BATCH - 1;

  let stopRequested = false;
  process.on('SIGINT', () => {
    console.log('\n[cet3-sync] Berhenti dengan aman, menyimpan checkpoint…');
    stopRequested = true;
  });

  const pool = new Pool({ connectionString, max: 3 });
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
      if (row.ketabOnlineBookId) existingCet3Ids.add(row.ketabOnlineBookId);
    }

    console.log(
      `[cet3-sync] Auto-resume dari halaman ${startPage} → ${endPage} (${ALL_MODE ? 'MODE ALL' : 'batch 25 hal'}) | delay=${DELAY_MS}ms`,
    );
    console.log(
      `[cet3-sync] Akumulasi sebelumnya: tertaut=${cp.totalLinked} | baru=${cp.totalInserted} | disaring=${cp.totalFiltered}`,
    );

    let sessionLinked = 0;
    let sessionInserted = 0;
    let sessionFiltered = 0;
    let emptyStreak = 0;

    for (let page = startPage; page <= endPage; page += 1) {
      if (stopRequested) break;

      let rows: Awaited<ReturnType<typeof getBooks>> = [];
      let fetchedOk = false;

      for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
          rows = await getBooks({ page, limit: LIMIT });
          fetchedOk = true;
          break;
        } catch (err: unknown) {
          console.warn(
            `[cet3-sync] page ${page} percobaan ${attempt}/3 gagal:`,
            err instanceof Error ? err.message : String(err),
          );
          await sleep(DELAY_MS * 3 * attempt);
        }
      }

      if (!fetchedOk || !Array.isArray(rows) || rows.length === 0) {
        emptyStreak += 1;
        if (emptyStreak >= 3) {
          console.log('[cet3-sync] Seluruh halaman katalog sudah selesai dicapai!');
          break;
        }
        continue;
      }
      emptyStreak = 0;

      for (const b of rows) {
        if (stopRequested) break;
        if (typeof b.id !== 'number' || existingCet3Ids.has(b.id)) continue;

        const cleanTitle = stripNullBytes(stripHtmlTags(b.title ?? '')).replace(/\s+/g, ' ').trim();
        const rawAuthor = stripNullBytes(b.authors?.[0]?.name ?? '');
        const authorName = rawAuthor || 'مؤلف غير محدد';
        const cleanInfo = b.info ? stripNullBytes(b.info) || null : null;
        const catNames = Array.isArray(b.categories)
          ? b.categories.map((c) => stripNullBytes(c.name ?? '')).filter(Boolean)
          : [];

        if (
          !isValidArabicCet3Book({
            lang: b.lang,
            title: cleanTitle,
            authorName,
            categoryNames: catNames,
          })
        ) {
          sessionFiltered += 1;
          cp.totalFiltered += 1;
          continue;
        }

        const normTitle = normalizeArabicSearch(cleanTitle);
        const matchedBookId = byNormTitle.get(normTitle);

        try {
          if (matchedBookId) {
            await db
              .update(schema.maktabahBooks)
              .set({ ketabOnlineBookId: b.id, updatedAt: new Date() })
              .where(eq(schema.maktabahBooks.id, matchedBookId));
            existingCet3Ids.add(b.id);
            sessionLinked += 1;
            cp.totalLinked += 1;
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
                bookInfoAr: cleanInfo,
                totalPages: Math.max(1, Number(b.pages_count ?? 1) || 1),
                totalVolumes: Math.max(1, Number(b.parts_count ?? 1) || 1),
                syncStatus: 'partial',
                isPublished: true,
              })
              .onConflictDoNothing();
            existingCet3Ids.add(b.id);
            byNormTitle.set(normTitle, `kitab-c3-${b.id}`);
            sessionInserted += 1;
            cp.totalInserted += 1;
          }
        } catch (err: unknown) {
          console.warn(
            `  [lewati kitab #${b.id}] gagal simpan:`,
            err instanceof Error ? err.message.split('\n')[0] : String(err),
          );
        }
      }

      if (!stopRequested) {
        cp.lastCompletedPage = page;
        saveCheckpoint(cp);
      }

      const pct = ALL_MODE ? '' : ` (${Math.round(((page - startPage + 1) / PAGES_BATCH) * 100)}%)`;
      console.log(
        `  · hal ${page}${pct} | sesi: +${sessionLinked} tautan, +${sessionInserted} baru, ${sessionFiltered} disaring | total: ${cp.totalLinked + cp.totalInserted}`,
      );
      await sleep(DELAY_MS);
    }

    saveCheckpoint(cp);
    console.log(
      `\n[cet3-sync selesai] Checkpoint tersimpan di halaman ${cp.lastCompletedPage}.`,
    );
    console.log(
      `  Sesi ini : tertaut=${sessionLinked} | baru=${sessionInserted} | disaring=${sessionFiltered}`,
    );
    console.log(
      `  Total DB : tertaut=${cp.totalLinked} | baru=${cp.totalInserted} | jalankan "bun run maktabah:sync-cet3" lagi kapan saja untuk lanjut otomatis.`,
    );
  } finally {
    await pool.end();
  }
}

void main();
