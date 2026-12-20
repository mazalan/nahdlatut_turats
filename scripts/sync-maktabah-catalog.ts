/**
 * Full-Corpus Catalog Metadata Indexer CLI:
 * Seeds all 40 classical categories and indexes real book metadata entries
 * (title, author, turathAuthorId, category, turathBookId) from Turath.io into
 * local PostgreSQL (`maktabah_books`) — tiny storage (~3-5 MB for ~8,609 books!)
 * so `/kitab` feels immediately complete across all 7 Rumpun & 40 Disiplin Ilmu.
 *
 * Book contents & full bibliography (`meta.info`, `toc`) are hydrated smoothly
 * in the background when opened (or harvested via `bun run maktabah:harvest`).
 *
 * Usage:
 *   bun run maktabah:sync-catalog                    # Fast curated pass (~1,000+ books)
 *   bun run maktabah:sync-catalog-full               # Full sweep across letters, bigrams & authors
 *   bun run maktabah:sync-catalog --full --skip-authors
 *   bun run maktabah:sync-catalog --full --limit=50 --delay=280
 */
import { randomUUID } from 'node:crypto';
import { count, eq, isNotNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from '../src/db/schema';
import { normalizeArabicSearch } from '../src/lib/arabic';
import { MAKTABAH_CATEGORIES } from '../src/lib/maktabah/categories';

const TURATH_MCP_URL = process.env.TURATH_MCP_URL ?? 'https://mcp.turath.io/mcp';

const CATALOG_SEED_QUERIES: readonly string[] = [
  'تفسير',
  'صحيح',
  'سنن',
  'مسند',
  'شرح',
  'حاشية',
  'فتح',
  'المجموع',
  'المنهاج',
  'الأصول',
  'الفقه',
  'القواعد',
  'التوحيد',
  'العقيدة',
  'إحياء',
  'الأذكار',
  'السيرة',
  'تاريخ',
  'طبقات',
  'النحو',
  'الصرف',
  'البلاغة',
  'معجم',
  'الأدب',
  'المنطق',
  'الفتاوى',
  'الفرائض',
  'الروض',
  'نهاية',
  'تحفة',
  'مغني',
  'الوجيز',
  'الوسيط',
  'الرسالة',
  'الأربعين',
  'رياض',
  'بلوغ',
  'الألفية',
  'الآجرومية',
  'سفينة',
];

const ARABIC_LETTERS: readonly string[] = [
  'أ',
  'ب',
  'ت',
  'ث',
  'ج',
  'ح',
  'خ',
  'د',
  'ذ',
  'ر',
  'ز',
  'س',
  'ش',
  'ص',
  'ض',
  'ط',
  'ظ',
  'ع',
  'غ',
  'ف',
  'ق',
  'ك',
  'ل',
  'م',
  'ن',
  'ه',
  'و',
  'ي',
];

const HIGH_YIELD_PREFIXES: readonly string[] = [
  'ال',
  'الا',
  'الب',
  'الت',
  'الث',
  'الج',
  'الح',
  'الخ',
  'الد',
  'الذ',
  'الر',
  'الز',
  'الس',
  'الش',
  'الص',
  'الض',
  'الط',
  'الظ',
  'الع',
  'الغ',
  'الف',
  'الق',
  'الك',
  'الل',
  'الم',
  'الن',
  'اله',
  'الو',
  'الي',
  'أب',
  'اب',
  'إب',
  'أم',
  'ام',
  'أن',
  'ان',
  'بر',
  'تب',
  'تح',
  'تخ',
  'تد',
  'تذ',
  'تر',
  'تز',
  'تس',
  'تش',
  'تص',
  'تع',
  'تق',
  'تل',
  'تم',
  'تن',
  'ته',
  'تو',
  'تي',
  'جامع',
  'جمع',
  'جواهر',
  'درر',
  'دلائل',
  'ديوان',
  'رسائل',
  'رسالة',
  'رد',
  'زبدة',
  'سبل',
  'سلسلة',
  'سيرة',
  'شذرات',
  'شمائل',
  'ضوء',
  'طرق',
  'عمدة',
  'عيون',
  'غريب',
  'فوائد',
  'قواعد',
  'كشف',
  'لباب',
  'لطائف',
  'لمع',
  'مباحث',
  'مختصر',
  'مدارك',
  'مذكرة',
  'مسائل',
  'مشكاة',
  'مصنف',
  'معارج',
  'معاني',
  'مقدمة',
  'مناقب',
  'منظومة',
  'مواهب',
  'نظم',
  'نفح',
  'نور',
  'هداية',
  'وصايا',
];

const AUTHOR_DISCOVERY_QUERIES: readonly string[] = [
  ...ARABIC_LETTERS,
  'ابن',
  'أبو',
  'عبد',
  'محمد',
  'أحمد',
  'علي',
  'إبراهيم',
  'الحسن',
  'الحسين',
  'السيد',
  'الشيخ',
  'القاضي',
  'الحافظ',
  'الإمام',
  'الدمشقي',
  'المصري',
  'البغدادي',
  'الأنصاري',
  'المالكي',
  'الشافعي',
  'الحنفي',
  'الحنبلي',
  'القرطبي',
  'الأندلسي',
  'الذهبي',
  'السيوطي',
  'النووي',
];

interface TurathDiscoveredBook {
  id?: number;
  name?: string;
  author_id?: number;
  author_name?: string;
  cat_id?: number;
  page_count?: number;
}

interface TurathDiscoveredAuthor {
  id?: number;
  name?: string;
}

interface TurathDiscoverResponse {
  counts?: { books?: number; authors?: number; cats?: number };
  books?: TurathDiscoveredBook[];
  authors?: TurathDiscoveredAuthor[];
}

function parseNumericArg(name: string, fallback: number, min: number, max: number): number {
  const prefix = `--${name}=`;
  const arg = process.argv.find((a) => a.startsWith(prefix));
  const n = arg ? Number(arg.slice(prefix.length)) : fallback;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.floor(n))) : fallback;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callDiscoverTurath(
  args: { kind: 'books' | 'authors' | 'all'; q?: string | null; limit?: number },
  attempt = 1,
): Promise<TurathDiscoverResponse | null> {
  try {
    const res = await fetch(TURATH_MCP_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        'User-Agent': 'NahdlatutTurats-CatalogSync/2.0',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: Date.now(),
        method: 'tools/call',
        params: {
          name: 'discover_turath',
          arguments: {
            kind: args.kind,
            q: args.q ?? null,
            limit: args.limit ?? 50,
          },
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!res.ok) {
      if (attempt < 2 && res.status >= 500) {
        await sleep(750);
        return callDiscoverTurath(args, attempt + 1);
      }
      return null;
    }

    const text = await res.text();
    const jsonLine = text.startsWith('data:')
      ? (text
          .split('\n')
          .find((l) => l.startsWith('data:'))
          ?.slice(5)
          .trim() ?? '')
      : text;
    if (!jsonLine) return null;

    const rpc = JSON.parse(jsonLine) as {
      result?: {
        structuredContent?: TurathDiscoverResponse;
        content?: { type: string; text?: string }[];
      };
    };
    if (rpc.result?.structuredContent) return rpc.result.structuredContent;
    const txt = rpc.result?.content?.find((c) => c.type === 'text' && c.text)?.text;
    if (!txt) return null;
    return JSON.parse(txt) as TurathDiscoverResponse;
  } catch {
    if (attempt < 2) {
      await sleep(750);
      return callDiscoverTurath(args, attempt + 1);
    }
    return null;
  }
}

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL belum diatur di .env');
  }

  const isFull = process.argv.includes('--full');
  const skipAuthors = process.argv.includes('--skip-authors');
  const limitPerQuery = parseNumericArg('limit', isFull ? 50 : 40, 5, 50);
  const delayMs = parseNumericArg('delay', isFull ? 260 : 350, 150, 2000);

  const pool = new Pool({ connectionString });
  const db = drizzle(pool, { schema });

  try {
    console.log('[catalog-sync] Menyemai 40 kategori disiplin ilmu...');
    for (const c of MAKTABAH_CATEGORIES) {
      await db
        .insert(schema.maktabahCategories)
        .values({
          id: c.id,
          shamelaCategoryId: c.shamelaCategoryId,
          nameAr: c.nameAr,
          nameId: c.nameId,
          slug: c.slug,
          coverTheme: c.coverTheme,
          sortOrder: c.sortOrder,
        })
        .onConflictDoNothing();
    }

    const corpusMeta = await callDiscoverTurath({ kind: 'all', limit: 1 });
    const targetTotal = corpusMeta?.counts?.books ?? 8609;
    console.log(
      `[catalog-sync] Mode: ${isFull ? 'FULL CORPUS' : 'CURATED'} | limit=${limitPerQuery} | delay=${delayMs}ms | target korpus=${targetTotal} kitab`,
    );

    // Preload known Turath book IDs so resuming is instantaneous and backfills missing author IDs.
    const existingRows = await db
      .select({
        turathBookId: schema.maktabahBooks.turathBookId,
        turathAuthorId: schema.maktabahBooks.turathAuthorId,
      })
      .from(schema.maktabahBooks)
      .where(isNotNull(schema.maktabahBooks.turathBookId));

    const knownAuthorsByBookId = new Map<number, number | null>();
    for (const row of existingRows) {
      if (row.turathBookId !== null) {
        knownAuthorsByBookId.set(row.turathBookId, row.turathAuthorId);
      }
    }
    console.log(`[catalog-sync] Sudah ada di DB lokal: ${knownAuthorsByBookId.size} kitab Turath.`);

    const catByShamelaId = new Map(MAKTABAH_CATEGORIES.map((c) => [c.shamelaCategoryId, c.id]));
    const executedBookQueries = new Set<string>();
    let newlyInserted = 0;
    let authorsBackfilled = 0;

    async function processBookQuery(term: string): Promise<number> {
      const normalizedTerm = term.trim();
      if (!normalizedTerm || executedBookQueries.has(normalizedTerm)) return 0;
      executedBookQueries.add(normalizedTerm);

      const res = await callDiscoverTurath({
        kind: 'books',
        q: normalizedTerm,
        limit: limitPerQuery,
      });
      const books = Array.isArray(res?.books) ? res.books : [];
      let addedHere = 0;

      for (const b of books) {
        if (typeof b.id !== 'number' || !b.name) continue;
        const incomingAuthorId = typeof b.author_id === 'number' ? b.author_id : null;

        if (knownAuthorsByBookId.has(b.id)) {
          const currentAuthorId = knownAuthorsByBookId.get(b.id);
          if (currentAuthorId === null && incomingAuthorId !== null) {
            await db
              .update(schema.maktabahBooks)
              .set({ turathAuthorId: incomingAuthorId })
              .where(eq(schema.maktabahBooks.turathBookId, b.id));
            knownAuthorsByBookId.set(b.id, incomingAuthorId);
            authorsBackfilled += 1;
          }
          continue;
        }

        const categoryId =
          (typeof b.cat_id === 'number' ? catByShamelaId.get(b.cat_id) : undefined) ?? 'mcat-39';

        await db
          .insert(schema.maktabahBooks)
          .values({
            id: `book-${randomUUID()}`,
            slug: `kitab-t-${b.id}`,
            shamelaBookId: null,
            turathBookId: b.id,
            turathAuthorId: incomingAuthorId,
            categoryId,
            titleAr: b.name.trim(),
            titleLatin: b.name.trim(),
            arabicNormalized: normalizeArabicSearch(b.name),
            authorNameAr: (b.author_name ?? 'مؤلف غير محدد').trim(),
            authorNameLatin: (b.author_name ?? 'Pengarang Klasik').trim(),
            totalPages: Math.max(1, Number(b.page_count ?? 1) || 1),
            totalVolumes: 1,
            syncStatus: 'partial',
            isPublished: true,
          })
          .onConflictDoNothing();

        knownAuthorsByBookId.set(b.id, incomingAuthorId);
        addedHere += 1;
        newlyInserted += 1;
      }

      await sleep(delayMs);
      return addedHere;
    }

    // Phase 1: 40 Curated discipline keywords
    console.log('[fase 1] Menyisir 40 kata kunci disiplin ilmu...');
    for (const term of CATALOG_SEED_QUERIES) {
      const added = await processBookQuery(term);
      if (!isFull) {
        console.log(`  · "${term}": +${added} kitab baru (total unik: ${knownAuthorsByBookId.size})`);
      }
    }
    console.log(
      `[fase 1 selesai] total unik=${knownAuthorsByBookId.size} | baru=+${newlyInserted}`,
    );

    if (isFull) {
      // Phase 2 & 3: All 28 Arabic letters + high-yield prefixes
      const phase2Terms = [...ARABIC_LETTERS, ...HIGH_YIELD_PREFIXES];
      console.log(`[fase 2] Menyisir ${phase2Terms.length} huruf & prefiks produktif Arab...`);
      for (let i = 0; i < phase2Terms.length; i++) {
        const term = phase2Terms[i];
        if (!term) continue;
        await processBookQuery(term);
        if ((i + 1) % 20 === 0 || i === phase2Terms.length - 1) {
          const pct = ((knownAuthorsByBookId.size / targetTotal) * 100).toFixed(1);
          console.log(
            `  · progres ${i + 1}/${phase2Terms.length} | unik=${knownAuthorsByBookId.size}/${targetTotal} (${pct}%) | baru=+${newlyInserted}`,
          );
        }
      }

      // Phase 4: Discover authors across alphabet & sweep books by author name
      if (!skipAuthors) {
        console.log('[fase 3] Mengumpulkan indeks pengarang untuk penyisiran lanjutan...');
        const authorNames = new Set<string>();
        for (const aq of AUTHOR_DISCOVERY_QUERIES) {
          const res = await callDiscoverTurath({ kind: 'authors', q: aq, limit: 50 });
          for (const a of res?.authors ?? []) {
            if (typeof a.name === 'string' && a.name.trim().length >= 2) {
              authorNames.add(a.name.trim());
            }
          }
          await sleep(delayMs);
        }

        const uniqueAuthors = Array.from(authorNames);
        console.log(
          `[fase 3] Ditemukan ${uniqueAuthors.length} nama pengarang unik. Menyisir kitab per pengarang...`,
        );

        for (let i = 0; i < uniqueAuthors.length; i++) {
          const authorName = uniqueAuthors[i];
          if (!authorName) continue;
          await processBookQuery(authorName);
          if ((i + 1) % 50 === 0 || i === uniqueAuthors.length - 1) {
            const pct = ((knownAuthorsByBookId.size / targetTotal) * 100).toFixed(1);
            console.log(
              `  · pengarang ${i + 1}/${uniqueAuthors.length} | unik=${knownAuthorsByBookId.size}/${targetTotal} (${pct}%) | baru=+${newlyInserted}`,
            );
          }
        }
      }
    }

    const [finalRow] = await db.select({ total: count() }).from(schema.maktabahBooks);
    console.log(
      `[selesai] Kitab baru: +${newlyInserted} | author_id dilengkapi: ${authorsBackfilled} | total di PostgreSQL: ${Number(finalRow?.total ?? 0)}`,
    );
  } finally {
    await pool.end();
  }
}

void main().catch((err: unknown) => {
  console.error('[catalog-sync] gagal:', err);
  process.exit(1);
});
