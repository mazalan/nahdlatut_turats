/**
 * Lightweight Catalog Metadata Indexer CLI:
 * Seeds all 40 classical categories and indexes hundreds/thousands of real book
 * metadata entries (title, author, category, turathBookId) from Turath.io into
 * local PostgreSQL (`maktabah_books`) — tiny storage (~2 MB for 5,000 books!)
 * so `/kitab` looks immediately complete across all 7 Rumpun & 40 Disiplin Ilmu.
 *
 * Book contents & Fihris are then hydrated transparently in the background when
 * opened (or harvested in batches via `bun run maktabah:harvest`).
 *
 * Usage:
 *   bun run maktabah:sync-catalog
 *   bun run maktabah:sync-catalog --limit=50
 */
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from '../src/db/schema';
import { normalizeArabicSearch } from '../src/lib/arabic';
import { MAKTABAH_CATEGORIES } from '../src/lib/maktabah/categories';

const TURATH_MCP_URL = process.env.TURATH_MCP_URL ?? 'https://mcp.turath.io/mcp';

// Curated classical Arabic seed queries covering all 7 Rumpun & pesantren core texts.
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

interface TurathDiscoveredBook {
  id?: number;
  name?: string;
  author_name?: string;
  cat_id?: number;
  page_count?: number;
}

function parseLimit(): number {
  const arg = process.argv.find((a) => a.startsWith('--limit='));
  const n = arg ? Number(arg.slice('--limit='.length)) : 40;
  return Number.isFinite(n) ? Math.min(50, Math.max(5, Math.floor(n))) : 40;
}

async function discoverTurathBatch(query: string, limit: number): Promise<TurathDiscoveredBook[]> {
  try {
    const res = await fetch(TURATH_MCP_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        'User-Agent': 'NahdlatutTurats-CatalogSync/1.0',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: Date.now(),
        method: 'tools/call',
        params: {
          name: 'discover_turath',
          arguments: { kind: 'books', q: query, limit },
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });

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
        structuredContent?: { books?: TurathDiscoveredBook[] };
        content?: { type: string; text?: string }[];
      };
    };
    if (rpc.result?.structuredContent?.books) return rpc.result.structuredContent.books;
    const txt = rpc.result?.content?.find((c) => c.type === 'text' && c.text)?.text;
    if (!txt) return [];
    const parsed = JSON.parse(txt) as { books?: TurathDiscoveredBook[] };
    return Array.isArray(parsed.books) ? parsed.books : [];
  } catch {
    return [];
  }
}

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL belum diatur di .env');
  }

  const limitPerQuery = parseLimit();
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

    const catByShamelaId = new Map(MAKTABAH_CATEGORIES.map((c) => [c.shamelaCategoryId, c.id]));
    const seenIds = new Set<number>();
    let insertedTotal = 0;

    for (const term of CATALOG_SEED_QUERIES) {
      const books = await discoverTurathBatch(term, limitPerQuery);
      let batchAdded = 0;

      for (const b of books) {
        if (typeof b.id !== 'number' || !b.name || seenIds.has(b.id)) continue;
        seenIds.add(b.id);

        const categoryId =
          (typeof b.cat_id === 'number' ? catByShamelaId.get(b.cat_id) : undefined) ?? 'mcat-39';

        await db
          .insert(schema.maktabahBooks)
          .values({
            id: `book-${randomUUID()}`,
            slug: `kitab-t-${b.id}`,
            shamelaBookId: null,
            turathBookId: b.id,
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

        batchAdded += 1;
        insertedTotal += 1;
      }

      console.log(`  · "${term}": ${books.length} ditemukan (${batchAdded} unik diproses)`);
      await new Promise((r) => setTimeout(r, 350));
    }

    console.log(`[selesai] Total metadata kitab unik terindeks: ${insertedTotal}`);
  } finally {
    await pool.end();
  }
}

void main().catch((err: unknown) => {
  console.error('[catalog-sync] gagal:', err);
  process.exit(1);
});
