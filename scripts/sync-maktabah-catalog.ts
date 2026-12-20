/**
 * Full-Corpus Catalog Metadata Indexer CLI (with persistent checkpoint & --deep mode):
 * Seeds all 40 classical categories and indexes real book metadata entries
 * (title, author, turathAuthorId, category, turathBookId) from Turath.io into
 * local PostgreSQL (`maktabah_books`) — tiny storage (~3-5 MB for ~8,609 books!)
 * so `/kitab` feels immediately complete across all 7 Rumpun & 40 Disiplin Ilmu.
 *
 * Book contents & full bibliography (`meta.info`, `toc`) are hydrated smoothly
 * in the background when opened (or harvested via `bun run maktabah:harvest`).
 *
 * Usage:
 *   bun run maktabah:sync-catalog                               # Fast curated pass
 *   bun run maktabah:sync-catalog-full                          # Seed terms + prefixes + base authors
 *   bun run maktabah:sync-catalog-deep                          # Deep sweep: DB authors + 2-letter bigrams + expanded authors
 *   bun run maktabah:sync-catalog-deep -- --max-queries=300     # Run in resumable chunks
 *   bun run maktabah:sync-catalog-deep -- --reset-checkpoint    # Ignore previous checkpoint
 */
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { count, eq, isNotNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from '../src/db/schema';
import { normalizeArabicSearch } from '../src/lib/arabic';
import { MAKTABAH_CATEGORIES } from '../src/lib/maktabah/categories';

const TURATH_MCP_URL = process.env.TURATH_MCP_URL ?? 'https://mcp.turath.io/mcp';
const CHECKPOINT_PATH = join(process.cwd(), '.cache', 'turath-catalog-checkpoint.json');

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

const DEEP_TITLE_KEYWORDS: readonly string[] = [
  'مصباح',
  'منهاج',
  'منهج',
  'إتحاف',
  'إرشاد',
  'إيضاح',
  'بداية',
  'بدائع',
  'بيان',
  'تبصرة',
  'تبيين',
  'تذكرة',
  'تسهيل',
  'تصحيح',
  'توضيح',
  'تيسير',
  'جامع',
  'حلية',
  'خزانة',
  'خلاصة',
  'دقائق',
  'ذخيرة',
  'روضة',
  'زاد',
  'سراج',
  'سلم',
  'شذور',
  'شفاء',
  'صحاح',
  'صفوة',
  'ضياء',
  'طراز',
  'غاية',
  'فروق',
  'فصول',
  'فضائل',
  'فهرس',
  'قانون',
  'قوت',
  'كافية',
  'كنز',
  'لوامع',
  'مبسوط',
  'متن',
  'مجلة',
  'مجمع',
  'محاضرات',
  'محصول',
  'مدخل',
  'مذاهب',
  'مراقي',
  'مرقاة',
  'مسالك',
  'مسند',
  'مشارق',
  'مطالب',
  'معالم',
  'معيار',
  'مفاتيح',
  'مقاصد',
  'مقالات',
  'ملخص',
  'مناسك',
  'منتقى',
  'منثور',
  'منحة',
  'مواعظ',
  'ميزان',
  'ناسخ',
  'نبذة',
  'نخب',
  'نزهة',
  'نكت',
  'وجيز',
  'وسيلة',
  'وفيات',
  'ينابيع',
  'جزء',
  'أمالي',
  'فوائد',
  'أخبار',
  'أحكام',
  'آداب',
  'أسباب',
  'أصول',
  'أعلام',
  'أنساب',
  'بدع',
  'تراجم',
  'تعليقات',
  'تقريب',
  'تهذيب',
  'ثبت',
  'جمل',
  'حكم',
  'خطب',
  'ردود',
  'زوائد',
  'شروط',
  'صلوات',
  'عجائب',
  'غرر',
  'فتوح',
  'فراغ',
  'فقه',
  'قراءات',
  'قصائد',
  'لؤلؤ',
  'مائة',
  'مجالس',
  'محاسن',
  'مختار',
  'مراسيل',
  'مصابيح',
  'معجم',
  'مفاخر',
  'مقدمات',
  'منازل',
  'منح',
  'منسك',
  'مورد',
  'نجوم',
  'نصوص',
  'نظرات',
  'نوادر',
  'هامش',
  'وقف',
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

const DEEP_AUTHOR_DISCOVERY_QUERIES: readonly string[] = [
  'يحيى',
  'موسى',
  'عيسى',
  'داود',
  'سليمان',
  'يوسف',
  'عثمان',
  'بكر',
  'حفص',
  'زيد',
  'مالك',
  'جعفر',
  'زكريا',
  'شهاب',
  'منصور',
  'ناصر',
  'طاهر',
  'خالد',
  'سالم',
  'صالح',
  'سعيد',
  'عمر',
  'حمزة',
  'إسماعيل',
  'إسحاق',
  'يعقوب',
  'هارون',
  'شعيب',
  'أنس',
  'مسلم',
  'جابر',
  'سعد',
  'معاذ',
  'طلحة',
  'قتادة',
  'هشام',
  'سفيان',
  'الطبري',
  'الرازي',
  'الغزالي',
  'الماوردي',
  'البيهقي',
  'الطبراني',
  'الخطيب',
  'السبكي',
  'العراقي',
  'البصري',
  'الكوفي',
  'المكي',
  'المدني',
  'القزويني',
  'النيسابوري',
  'الأصفهاني',
  'الجرجاني',
  'الزمخشري',
  'التفتازاني',
  'المبرد',
  'الأنباري',
  'الثعالبي',
  'الحموي',
  'المقري',
  'الزركلي',
  'الشنقيطي',
  'الهندي',
  'اليمني',
  'الصنعاني',
  'الفاسي',
  'التونسي',
  'المغربي',
  'الحلبي',
  'الشامي',
  'العثيمين',
  'الألباني',
  'الهيتمي',
  'الرملي',
  'الشربيني',
  'الباجوري',
  'القليوبي',
  'البناني',
  'الفيومي',
  'الخوارزمي',
  'المقدسي',
  'البخاري',
  'الترمذي',
  'النسائي',
];

const BIGRAM_SECOND_LETTERS: readonly string[] = [
  'ا',
  'ب',
  'ت',
  'ج',
  'ح',
  'خ',
  'د',
  'ر',
  'ز',
  'س',
  'ش',
  'ص',
  'ط',
  'ع',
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

const ULTRA_COMPOUND_QUERIES: readonly string[] = [
  'شرح ال',
  'حاشية ال',
  'مختصر ال',
  'تفسير ال',
  'كتاب ال',
  'رسالة ال',
  'رسالة في',
  'ديوان ال',
  'الجزء ال',
  'القول ال',
  'الدر ال',
  'الفتح ال',
  'الجامع ال',
  'الروض ال',
  'الرد على',
  'في بيان',
  'في أحكام',
  'في فضائل',
  'في أصول',
  'في علم',
  'في شرح',
  'أحكام ال',
  'مسائل ال',
  'فتاوى ال',
  'مجموع ال',
  'أخبار ال',
  'تاريخ ال',
  'طبقات ال',
  'معجم ال',
  'مناقب ال',
  'فوائد ال',
  'تحفة ال',
  'بغية ال',
  'نهاية ال',
  'عمدة ال',
  'كشف ال',
  'إتحاف ال',
  'تنبيه ال',
  'تذكرة ال',
  'الأربعون',
  'الأربعين',
  'ألفية',
  'منظومة',
  'قصيدة',
  'لامية',
  'ميمية',
  'نونية',
  'عقيدة',
  'مقدمة',
  'وصية',
  'إجازة',
  'مشيخة',
  'فهرسة',
  'السنن',
  'المسند',
  'المعجم',
  'المصنف',
  'المستدرك',
  'الأمالي',
  'النسخة',
  'تعليق',
  'تعليقة',
  'تقريرات',
  'تقرير',
  'إملاء',
  'اختصار',
  'تهذيب ال',
  'تخريج',
  'تذييل',
  'ذيل',
  'تكملة',
  'ملحق',
  'فهرس ال',
  'معاني',
  'غريب',
  'مشكل',
  'مختلف',
  'ناسخ ال',
  'أسباب ال',
  'فضائل ال',
  'شمائل',
  'دلائل',
  'بشارة',
  'البرهان',
  'الإقناع',
  'الإرشاد',
  'الإيضاح',
  'التحرير',
  'التحقيق',
  'التلخيص',
  'التمهيد',
  'التنقيح',
  'التيسير',
  'الخلاصة',
  'الدقائق',
  'الذخيرة',
  'الرسائل',
  'الزوائد',
  'السراج',
  'الشفا',
  'الصفوة',
  'العقد',
  'الغاية',
  'الفروق',
  'الفصول',
  'القواعد',
  'الكافي',
  'الكنز',
  'اللباب',
  'اللمع',
  'المبسوط',
  'المجموع',
  'المحرر',
  'المحصول',
  'المدخل',
  'المستصفى',
  'المصباح',
  'المغني',
  'المقنع',
  'المنثور',
  'المنهاج',
  'المواهب',
  'الموطأ',
  'الميزان',
  'الناسخ',
  'النكت',
  'النهاية',
  'الوجيز',
  'الوسيط',
  'الهداية',
];

const ULTRA_CAT_SEARCH_WORDS: readonly string[] = ['الحمد', 'باب', 'قال', 'فصل', 'الله'];

interface TurathSearchHit {
  book_id?: number;
  author_id?: number;
  cat_id?: number;
  book_name?: string;
}

interface TurathSearchResponse {
  data?: TurathSearchHit[];
  hits?: TurathSearchHit[];
  results?: TurathSearchHit[];
}

interface TurathBookDetail {
  id?: number;
  name?: string;
  author_id?: number;
  author_name?: string;
  cat_id?: number;
  page_count?: number;
  info?: string;
  info_long?: string;
}

interface SyncCheckpoint {
  executedBookQueries: string[];
  executedAuthorQueries: string[];
  updatedAt: string;
}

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

function loadCheckpoint(reset: boolean): SyncCheckpoint {
  if (reset || !existsSync(CHECKPOINT_PATH)) {
    return {
      executedBookQueries: [],
      executedAuthorQueries: [],
      updatedAt: new Date().toISOString(),
    };
  }
  try {
    const raw = JSON.parse(readFileSync(CHECKPOINT_PATH, 'utf8')) as Partial<SyncCheckpoint>;
    return {
      executedBookQueries: Array.isArray(raw.executedBookQueries) ? raw.executedBookQueries : [],
      executedAuthorQueries: Array.isArray(raw.executedAuthorQueries)
        ? raw.executedAuthorQueries
        : [],
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    };
  } catch {
    return {
      executedBookQueries: [],
      executedAuthorQueries: [],
      updatedAt: new Date().toISOString(),
    };
  }
}

function saveCheckpoint(bookQueries: Set<string>, authorQueries: Set<string>): void {
  try {
    mkdirSync(join(process.cwd(), '.cache'), { recursive: true });
    const payload: SyncCheckpoint = {
      executedBookQueries: Array.from(bookQueries),
      executedAuthorQueries: Array.from(authorQueries),
      updatedAt: new Date().toISOString(),
    };
    writeFileSync(CHECKPOINT_PATH, JSON.stringify(payload));
  } catch {
    // Ignore local cache write errors gracefully.
  }
}

async function callTurathTool<T>(
  toolName: string,
  toolArgs: Record<string, unknown>,
  attempt = 1,
): Promise<T | null> {
  try {
    const res = await fetch(TURATH_MCP_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        'User-Agent': 'NahdlatutTurats-CatalogSync/4.0',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: Date.now() + Math.floor(Math.random() * 1000),
        method: 'tools/call',
        params: {
          name: toolName,
          arguments: toolArgs,
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!res.ok) {
      if (attempt < 2 && res.status >= 500) {
        await sleep(750);
        return callTurathTool<T>(toolName, toolArgs, attempt + 1);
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
        structuredContent?: T;
        content?: { type: string; text?: string }[];
      };
    };
    if (rpc.result?.structuredContent) return rpc.result.structuredContent;
    const txt = rpc.result?.content?.find((c) => c.type === 'text' && c.text)?.text;
    if (!txt) return null;
    return JSON.parse(txt) as T;
  } catch {
    if (attempt < 2) {
      await sleep(750);
      return callTurathTool<T>(toolName, toolArgs, attempt + 1);
    }
    return null;
  }
}

async function callDiscoverTurath(
  args: { kind: 'books' | 'authors' | 'all'; q?: string | null; limit?: number },
): Promise<TurathDiscoverResponse | null> {
  return callTurathTool<TurathDiscoverResponse>('discover_turath', {
    kind: args.kind,
    q: args.q ?? null,
    limit: args.limit ?? 50,
  });
}

async function runWithConcurrency<T>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, idx: number) => Promise<void>,
  shouldStop: () => boolean,
): Promise<void> {
  let cursor = 0;
  const runners = Array.from({ length: Math.max(1, concurrency) }, async () => {
    while (!shouldStop()) {
      const idx = cursor;
      cursor += 1;
      if (idx >= items.length) break;
      const item = items[idx];
      if (item === undefined) continue;
      await worker(item, idx);
    }
  });
  await Promise.all(runners);
}

async function withDbRetry<T>(label: string, fn: () => Promise<T>, maxAttempts = 4): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        /ECONNREFUSED|ECONNRESET|ETIMEDOUT|EPIPE|Connection terminated|57P01|53300|0800/i.test(
          msg,
        ) ||
        (err instanceof Error &&
          err.cause instanceof Error &&
          /ECONNREFUSED|ECONNRESET|ETIMEDOUT|EPIPE|Connection terminated/i.test(err.cause.message));
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      const waitMs = 1500 * Math.pow(2, attempt - 1);
      console.warn(
        `  ! [db-retry] ${label} gagal sementara (${attempt}/${maxAttempts}), coba lagi dalam ${waitMs}ms...`,
      );
      await sleep(waitMs);
    }
  }
  throw lastErr;
}

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL belum diatur di .env');
  }

  const isUltra = process.argv.includes('--ultra');
  const isDeep = isUltra || process.argv.includes('--deep');
  const isFull = isDeep || process.argv.includes('--full');
  const skipAuthors = process.argv.includes('--skip-authors');
  const resetCheckpoint = process.argv.includes('--reset-checkpoint');
  const limitPerQuery = parseNumericArg('limit', isFull ? 50 : 40, 5, 50);
  const delayMs = parseNumericArg('delay', isDeep ? 180 : isFull ? 240 : 350, 100, 2000);
  const concurrency = parseNumericArg('concurrency', isDeep ? 2 : 1, 1, 3);
  const maxQueries = parseNumericArg('max-queries', 10_000, 10, 50_000);

  const checkpoint = loadCheckpoint(resetCheckpoint);
  const executedBookQueries = new Set<string>(checkpoint.executedBookQueries);
  const executedAuthorQueries = new Set<string>(checkpoint.executedAuthorQueries);

  let stopRequested = false;
  const handleSigint = (): void => {
    if (stopRequested) process.exit(130);
    stopRequested = true;
    console.log('\n[catalog-sync] Berhenti dengan rapi & menyimpan checkpoint...');
  };
  process.on('SIGINT', handleSigint);

  const pool = new Pool({
    connectionString,
    max: 3,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000,
    keepAlive: true,
  });
  pool.on('error', (err) => {
    console.warn('[pg-pool] idle connection warning:', err.message);
  });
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
      `[catalog-sync] Mode: ${isUltra ? 'ULTRA CORPUS (Al-Trigrams + Cat-Scoped)' : isDeep ? 'DEEP SWEEP' : isFull ? 'FULL CORPUS' : 'CURATED'} | limit=${limitPerQuery} | delay=${delayMs}ms | concurrency=${concurrency} | checkpoint=${executedBookQueries.size} query | target=${targetTotal}`,
    );

    const existingRows = await db
      .select({
        turathBookId: schema.maktabahBooks.turathBookId,
        turathAuthorId: schema.maktabahBooks.turathAuthorId,
        authorNameAr: schema.maktabahBooks.authorNameAr,
      })
      .from(schema.maktabahBooks)
      .where(isNotNull(schema.maktabahBooks.turathBookId));

    const knownAuthorsByBookId = new Map<number, number | null>();
    const dbAuthorNames = new Set<string>();
    for (const row of existingRows) {
      if (row.turathBookId !== null) {
        knownAuthorsByBookId.set(row.turathBookId, row.turathAuthorId);
      }
      if (row.authorNameAr && row.authorNameAr !== 'مؤلف غير محدد') {
        dbAuthorNames.add(row.authorNameAr.trim());
      }
    }
    console.log(
      `[catalog-sync] Sudah ada di DB lokal: ${knownAuthorsByBookId.size} kitab (${dbAuthorNames.size} nama pengarang unik).`,
    );

    const catByShamelaId = new Map(MAKTABAH_CATEGORIES.map((c) => [c.shamelaCategoryId, c.id]));
    let queriesSentThisRun = 0;
    let newlyInserted = 0;
    let authorsBackfilled = 0;
    let hitCapCount = 0;

    async function processBookQuery(term: string): Promise<number> {
      const normalizedTerm = term.trim();
      if (!normalizedTerm || executedBookQueries.has(normalizedTerm)) return 0;
      if (queriesSentThisRun >= maxQueries || stopRequested) return 0;

      executedBookQueries.add(normalizedTerm);
      queriesSentThisRun += 1;

      const res = await callDiscoverTurath({
        kind: 'books',
        q: normalizedTerm,
        limit: limitPerQuery,
      });
      const books = Array.isArray(res?.books) ? res.books : [];
      if (books.length >= limitPerQuery) hitCapCount += 1;

      let addedHere = 0;
      const pendingInserts: (typeof schema.maktabahBooks.$inferInsert)[] = [];
      const pendingAuthorBackfills: { bookId: number; authorId: number }[] = [];
      const stagedNewBookIds: { id: number; authorId: number | null; authorName: string | null }[] =
        [];

      for (const b of books) {
        if (typeof b.id !== 'number' || !b.name) continue;
        const incomingAuthorId = typeof b.author_id === 'number' ? b.author_id : null;

        if (knownAuthorsByBookId.has(b.id)) {
          const currentAuthorId = knownAuthorsByBookId.get(b.id);
          if (currentAuthorId === null && incomingAuthorId !== null) {
            pendingAuthorBackfills.push({ bookId: b.id, authorId: incomingAuthorId });
          }
          continue;
        }

        const categoryId =
          (typeof b.cat_id === 'number' ? catByShamelaId.get(b.cat_id) : undefined) ?? 'mcat-39';

        pendingInserts.push({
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
        });
        stagedNewBookIds.push({
          id: b.id,
          authorId: incomingAuthorId,
          authorName:
            b.author_name && b.author_name !== 'مؤلف غير محدد' ? b.author_name.trim() : null,
        });
      }

      try {
        if (pendingInserts.length > 0) {
          await withDbRetry(`insert batch "${normalizedTerm}"`, () =>
            db.insert(schema.maktabahBooks).values(pendingInserts).onConflictDoNothing(),
          );
          for (const s of stagedNewBookIds) {
            knownAuthorsByBookId.set(s.id, s.authorId);
            if (s.authorName) dbAuthorNames.add(s.authorName);
          }
          addedHere = pendingInserts.length;
          newlyInserted += pendingInserts.length;
        }

        for (const bf of pendingAuthorBackfills) {
          await withDbRetry(`backfill author_id=${bf.bookId}`, () =>
            db
              .update(schema.maktabahBooks)
              .set({ turathAuthorId: bf.authorId })
              .where(eq(schema.maktabahBooks.turathBookId, bf.bookId)),
          );
          knownAuthorsByBookId.set(bf.bookId, bf.authorId);
          authorsBackfilled += 1;
        }
      } catch (err) {
        // Unmark query in checkpoint so next resume retries this failed DB batch cleanly!
        executedBookQueries.delete(normalizedTerm);
        throw err;
      }

      if (queriesSentThisRun % 20 === 0) {
        saveCheckpoint(executedBookQueries, executedAuthorQueries);
      }

      await sleep(delayMs);
      return addedHere;
    }

    const shouldStop = (): boolean => stopRequested || queriesSentThisRun >= maxQueries;

    // Build pending book query list (automatically skips everything already in checkpoint!)
    const baseSeedQueries = Array.from(
      new Set([
        ...CATALOG_SEED_QUERIES,
        ...(isFull ? [...ARABIC_LETTERS, ...HIGH_YIELD_PREFIXES] : []),
        ...(isDeep ? DEEP_TITLE_KEYWORDS : []),
      ]),
    ).filter((q) => !executedBookQueries.has(q));

    if (baseSeedQueries.length > 0 && !shouldStop()) {
      console.log(`[fase 1] Menyisir ${baseSeedQueries.length} kata kunci/prefiks baru...`);
      await runWithConcurrency(
        baseSeedQueries,
        concurrency,
        async (term, i) => {
          await processBookQuery(term);
          if ((i + 1) % 30 === 0 || i === baseSeedQueries.length - 1) {
            const pct = ((knownAuthorsByBookId.size / targetTotal) * 100).toFixed(1);
            console.log(
              `  · kata kunci ${i + 1}/${baseSeedQueries.length} | unik=${knownAuthorsByBookId.size}/${targetTotal} (${pct}%) | baru=+${newlyInserted}`,
            );
          }
        },
        shouldStop,
      );
      saveCheckpoint(executedBookQueries, executedAuthorQueries);
    }

    // Deep Mode: Arabic 2-letter bigrams (high coverage across rare book titles)
    if (isDeep && !shouldStop()) {
      const bigrams: string[] = [];
      for (const a of ARABIC_LETTERS) {
        for (const b of BIGRAM_SECOND_LETTERS) {
          const term = `${a}${b}`;
          if (!executedBookQueries.has(term)) bigrams.push(term);
        }
      }
      if (bigrams.length > 0) {
        console.log(`[fase 2] Menyisir ${bigrams.length} bigram 2-huruf Arab baru...`);
        await runWithConcurrency(
          bigrams,
          concurrency,
          async (term, i) => {
            await processBookQuery(term);
            if ((i + 1) % 50 === 0 || i === bigrams.length - 1) {
              const pct = ((knownAuthorsByBookId.size / targetTotal) * 100).toFixed(1);
              console.log(
                `  · bigram ${i + 1}/${bigrams.length} | unik=${knownAuthorsByBookId.size}/${targetTotal} (${pct}%) | baru=+${newlyInserted}`,
              );
            }
          },
          shouldStop,
        );
        saveCheckpoint(executedBookQueries, executedAuthorQueries);
      }
    }

    // Author Discovery & Per-Author Book Sweep
    if (isFull && !skipAuthors && !shouldStop()) {
      const authorSeeds = Array.from(
        new Set([
          ...AUTHOR_DISCOVERY_QUERIES,
          ...(isDeep ? DEEP_AUTHOR_DISCOVERY_QUERIES : []),
        ]),
      ).filter((q) => !executedAuthorQueries.has(q));

      const discoveredAuthorNames = new Set<string>(isDeep ? dbAuthorNames : []);

      if (authorSeeds.length > 0) {
        console.log(
          `[fase 3] Menelusuri ${authorSeeds.length} query indeks pengarang baru...`,
        );
        await runWithConcurrency(
          authorSeeds,
          concurrency,
          async (aq) => {
            if (shouldStop()) return;
            executedAuthorQueries.add(aq);
            const res = await callDiscoverTurath({ kind: 'authors', q: aq, limit: 50 });
            for (const a of res?.authors ?? []) {
              if (typeof a.name === 'string' && a.name.trim().length >= 2) {
                discoveredAuthorNames.add(a.name.trim());
              }
            }
            await sleep(delayMs);
          },
          shouldStop,
        );
        saveCheckpoint(executedBookQueries, executedAuthorQueries);
      }

      const pendingAuthors = Array.from(discoveredAuthorNames).filter(
        (name) => !executedBookQueries.has(name),
      );
      if (pendingAuthors.length > 0 && !shouldStop()) {
        console.log(
          `[fase 4] Menyisir kitab untuk ${pendingAuthors.length} pengarang yang belum pernah dicek...`,
        );
        await runWithConcurrency(
          pendingAuthors,
          concurrency,
          async (authorName, i) => {
            await processBookQuery(authorName);
            if ((i + 1) % 50 === 0 || i === pendingAuthors.length - 1) {
              const pct = ((knownAuthorsByBookId.size / targetTotal) * 100).toFixed(1);
              console.log(
                `  · pengarang ${i + 1}/${pendingAuthors.length} | unik=${knownAuthorsByBookId.size}/${targetTotal} (${pct}%) | baru=+${newlyInserted}`,
              );
            }
          },
          shouldStop,
        );
        saveCheckpoint(executedBookQueries, executedAuthorQueries);
      }
    }

    // Ultra Mode: Al-trigrams + compound classical prefixes + category-scoped search_turath
    if (isUltra && !shouldStop()) {
      const ultraStems: string[] = [...ULTRA_COMPOUND_QUERIES];
      for (const a of ARABIC_LETTERS) {
        for (const b of BIGRAM_SECOND_LETTERS) {
          ultraStems.push(`ال${a}${b}`);
        }
      }
      const pendingUltraStems = Array.from(new Set(ultraStems)).filter(
        (term) => !executedBookQueries.has(term),
      );

      if (pendingUltraStems.length > 0 && !shouldStop()) {
        console.log(
          `[fase 5 - ultra] Menyisir ${pendingUltraStems.length} trigram "الـ" & frasa judul klasik...`,
        );
        await runWithConcurrency(
          pendingUltraStems,
          concurrency,
          async (term, i) => {
            await processBookQuery(term);
            if ((i + 1) % 50 === 0 || i === pendingUltraStems.length - 1) {
              const pct = ((knownAuthorsByBookId.size / targetTotal) * 100).toFixed(1);
              console.log(
                `  · ultra-stem ${i + 1}/${pendingUltraStems.length} | unik=${knownAuthorsByBookId.size}/${targetTotal} (${pct}%) | baru=+${newlyInserted}`,
              );
            }
          },
          shouldStop,
        );
        saveCheckpoint(executedBookQueries, executedAuthorQueries);
      }

      const catSearchTasks: { key: string; catId: number; word: string; page: number }[] = [];
      for (const cat of MAKTABAH_CATEGORIES) {
        for (const word of ULTRA_CAT_SEARCH_WORDS) {
          for (let page = 1; page <= 4; page++) {
            const key = `catsearch:${cat.shamelaCategoryId}:${word}:p${page}`;
            if (!executedBookQueries.has(key)) {
              catSearchTasks.push({ key, catId: cat.shamelaCategoryId, word, page });
            }
          }
        }
      }

      if (catSearchTasks.length > 0 && !shouldStop()) {
        console.log(
          `[fase 6 - ultra] Menyisir ${catSearchTasks.length} query search_turath terfokus per kategori (menembus cap 50 global)...`,
        );
        await runWithConcurrency(
          catSearchTasks,
          concurrency,
          async (task, i) => {
            if (shouldStop()) return;
            executedBookQueries.add(task.key);
            queriesSentThisRun += 1;

            const searchRes = await callTurathTool<TurathSearchResponse>('search_turath', {
              q: task.word,
              cat_id: [task.catId],
              page: task.page,
            });
            const hits = searchRes?.data ?? searchRes?.hits ?? searchRes?.results ?? [];
            const unseenBookIds = new Set<number>();
            for (const h of hits) {
              if (typeof h.book_id === 'number' && !knownAuthorsByBookId.has(h.book_id)) {
                unseenBookIds.add(h.book_id);
              }
            }

            for (const bookId of unseenBookIds) {
              if (shouldStop()) break;
              const detail = await callTurathTool<TurathBookDetail>('get_book', {
                book_id: bookId,
                include_indexes: false,
              });
              if (!detail || !detail.name) continue;
              const categoryId =
                (typeof detail.cat_id === 'number'
                  ? catByShamelaId.get(detail.cat_id)
                  : catByShamelaId.get(task.catId)) ?? 'mcat-39';
              const incomingAuthorId = typeof detail.author_id === 'number' ? detail.author_id : null;
              const infoText = [detail.info, detail.info_long]
                .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
                .join('\n')
                .trim();

              await withDbRetry(`insert ultra book ${bookId}`, () =>
                db
                  .insert(schema.maktabahBooks)
                  .values({
                    id: `book-${randomUUID()}`,
                    slug: `kitab-t-${bookId}`,
                    shamelaBookId: null,
                    turathBookId: bookId,
                    turathAuthorId: incomingAuthorId,
                    categoryId,
                    titleAr: detail.name!.trim(),
                    titleLatin: detail.name!.trim(),
                    arabicNormalized: normalizeArabicSearch(detail.name!),
                    authorNameAr: (detail.author_name ?? 'مؤلف غير محدد').trim(),
                    authorNameLatin: (detail.author_name ?? 'Pengarang Klasik').trim(),
                    bookInfoAr: infoText || null,
                    totalPages: Math.max(1, Number(detail.page_count ?? 1) || 1),
                    totalVolumes: 1,
                    syncStatus: 'partial',
                    isPublished: true,
                  })
                  .onConflictDoNothing(),
              );
              knownAuthorsByBookId.set(bookId, incomingAuthorId);
              newlyInserted += 1;
              await sleep(Math.min(delayMs, 150));
            }

            if (queriesSentThisRun % 20 === 0) {
              saveCheckpoint(executedBookQueries, executedAuthorQueries);
            }
            if ((i + 1) % 40 === 0 || i === catSearchTasks.length - 1) {
              const pct = ((knownAuthorsByBookId.size / targetTotal) * 100).toFixed(1);
              console.log(
                `  · cat-search ${i + 1}/${catSearchTasks.length} | unik=${knownAuthorsByBookId.size}/${targetTotal} (${pct}%) | baru=+${newlyInserted}`,
              );
            }
            await sleep(delayMs);
          },
          shouldStop,
        );
        saveCheckpoint(executedBookQueries, executedAuthorQueries);
      }
    }

    saveCheckpoint(executedBookQueries, executedAuthorQueries);
    const [finalRow] = await db.select({ total: count() }).from(schema.maktabahBooks);
    console.log(
      `[selesai] Query terkirim sesi ini: ${queriesSentThisRun} (terkena batas 50: ${hitCapCount}) | Kitab baru: +${newlyInserted} | author_id dilengkapi: ${authorsBackfilled} | total di PostgreSQL: ${Number(finalRow?.total ?? 0)} / ${targetTotal}`,
    );
    if (queriesSentThisRun === 0) {
      console.log(
        '[info] Semua query mode ini sudah tercatat di checkpoint. Gunakan `bun run maktabah:sync-catalog-ultra` atau tambah `--reset-checkpoint` untuk ulang.',
      );
    }
  } finally {
    process.off('SIGINT', handleSigint);
    saveCheckpoint(executedBookQueries, executedAuthorQueries);
    await pool.end();
  }
}

void main().catch((err: unknown) => {
  console.error('[catalog-sync] gagal:', err);
  process.exit(1);
});
