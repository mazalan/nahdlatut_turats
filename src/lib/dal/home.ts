import 'server-only';
import { count, desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { maktabahBooks, maktabahCategories, manuscripts, posts, ulama } from '@/db/schema';
import { getPublicWacanaArticles } from '@/lib/dal/cms';
import { getPublicEvents, getPublicStoreProducts } from '@/lib/dal/public-modules';
import { getSiteSettings } from '@/lib/dal/settings';
import type { WacanaArticle } from '@/lib/data/seed-content';
import type { StoreProduct } from '@/lib/data/store-data';
import type { TuratsEvent } from '@/lib/data/turats-data';
import type { CoverTheme } from '@/lib/maktabah/categories';
import type { HomeSettings } from '@/lib/validators/settings';

export interface HomeBookCard {
  slug: string;
  titleAr: string;
  titleLatin: string;
  authorNameAr: string;
  categoryName: string;
  coverTheme: CoverTheme;
  totalPages: number;
  isCuratedLocal: boolean;
}

export interface HomeTimelineEra {
  century: number;
  eraLabel: string;
  yearSpan: string;
  scholarName: string;
  arabicName: string;
  region: string;
  masterpiece: string;
  summary: string;
  portrait: string;
  href: string;
}

export interface HomePageData {
  settings: HomeSettings;
  stats: {
    manuscripts: number;
    ulama: number;
    provinces: number;
    books: number;
  };
  featuredBooks: HomeBookCard[];
  articles: WacanaArticle[];
  events: TuratsEvent[];
  products: StoreProduct[];
  timeline: HomeTimelineEra[];
}

const FALLBACK_HOME_BOOKS: readonly HomeBookCard[] = [
  {
    slug: 'kasyifatus-saja',
    titleAr: 'كاشفة السجا في شرح سفينة النجا',
    titleLatin: 'Kasyifatus Saja',
    authorNameAr: 'الشيخ محمد نووي البنتني',
    categoryName: 'Fikih Syafi’iyah',
    coverTheme: 'emerald',
    totalPages: 188,
    isCuratedLocal: true,
  },
  {
    slug: 'kitab-t-37648',
    titleAr: 'فتح القريب المجيب',
    titleLatin: 'Fath al-Qarib al-Mujib',
    authorNameAr: 'ابن قاسم الغزي',
    categoryName: 'Fikih Syafi’iyah',
    coverTheme: 'navy',
    totalPages: 368,
    isCuratedLocal: true,
  },
  {
    slug: 'kitab-t-11805',
    titleAr: 'إحياء علوم الدين',
    titleLatin: 'Ihya’ ‘Ulumuddin',
    authorNameAr: 'الإمام أبو حامد الغزالي',
    categoryName: 'Tasawuf & Akhlak',
    coverTheme: 'maroon',
    totalPages: 1940,
    isCuratedLocal: false,
  },
  {
    slug: 'kitab-t-9940',
    titleAr: 'رياض الصالحين',
    titleLatin: 'Riyadhus Shalihin',
    authorNameAr: 'الإمام يحيى بن شرف النووي',
    categoryName: 'Hadis & Syarahnya',
    coverTheme: 'leather',
    totalPages: 520,
    isCuratedLocal: false,
  },
  {
    slug: 'kitab-t-6120',
    titleAr: 'صحيح البخاري',
    titleLatin: 'Shahih al-Bukhari',
    authorNameAr: 'الإمام محمد بن إسماعيل البخاري',
    categoryName: 'Kutubus Sunnah',
    coverTheme: 'emerald',
    totalPages: 3420,
    isCuratedLocal: false,
  },
  {
    slug: 'kitab-t-734',
    titleAr: 'تفسير الجلالين',
    titleLatin: 'Tafsir al-Jalalayn',
    authorNameAr: 'جلال الدين المحلي والسيوطي',
    categoryName: 'Tafsir al-Qur’an',
    coverTheme: 'gold',
    totalPages: 840,
    isCuratedLocal: false,
  },
];

const DEFAULT_TIMELINE_ERAS: readonly HomeTimelineEra[] = [
  {
    century: 16,
    eraLabel: 'Abad 16',
    yearSpan: '1500–1600 M',
    scholarName: 'Hamzah Fansuri',
    arabicName: 'حَمْزَةُ الْفَنْصُوْرِيْ',
    region: 'Barus, Aceh',
    masterpiece: 'Asrar al-‘Arifin & Syair Perahu',
    summary:
      'Pelopor tradisi sastra sufistik Melayu Jawi yang mengawinkan estetika puisi dengan metafisika Islam awal di pesisir Sumatra.',
    portrait: '/images/portrait-ulama-1.jpg',
    href: '/ulama',
  },
  {
    century: 17,
    eraLabel: 'Abad 17',
    yearSpan: '1601–1700 M',
    scholarName: 'Syekh Abdurrauf as-Singkili',
    arabicName: 'عَبْدُ الرَّؤُوْفِ السِّنْكِلِيْ',
    region: 'Singkil, Aceh',
    masterpiece: 'Tarjuman al-Mustafid',
    summary:
      'Mufti besar Kesultanan Aceh yang melahirkan tafsir Al-Qur’an lengkap pertama berbahasa Melayu serta menjembatani sanad Madinah–Nusantara.',
    portrait: '/images/portrait-ulama-3.jpg',
    href: '/ulama',
  },
  {
    century: 18,
    eraLabel: 'Abad 18',
    yearSpan: '1701–1800 M',
    scholarName: 'Syekh M. Arsyad al-Banjari',
    arabicName: 'مُحَمَّدٌ أَرْشَدُ الْبَنْجَرِيْ',
    region: 'Martapura, Kalsel',
    masterpiece: 'Sabilal Muhtadin',
    summary:
      'Pengarang ensiklopedia fikih Melayu Jawi terbesar abad ke-18 yang menjadi rujukan peradilan agama dari Banjar hingga Semenanjung Melayu.',
    portrait: '/images/portrait-ulama-1.jpg',
    href: '/ulama',
  },
  {
    century: 19,
    eraLabel: 'Abad 19',
    yearSpan: '1813–1897 M',
    scholarName: 'Syaikh Nawawi al-Bantani',
    arabicName: 'مُحَمَّدٌ نَوَوِي الْبَنْتَنِيْ',
    region: 'Tanara, Banten · Makkah',
    masterpiece: 'Tafsir Marah Labid & Kasyifatus Saja',
    summary:
      'Sayyid Ulama al-Hijaz penulis lebih dari 115 kitab berbahasa Arab yang mencetak generasi pendiri pesantren besar di seluruh Nusantara.',
    portrait: '/images/portrait-ulama-1.jpg',
    href: '/ulama/syaikh-nawawi-al-bantani',
  },
  {
    century: 20,
    eraLabel: 'Abad 20',
    yearSpan: '1871–1947 M',
    scholarName: 'KH. M. Hasyim Asy’ari',
    arabicName: 'مُحَمَّدٌ هَاشِمٌ أَشْعَرِيْ',
    region: 'Tebuireng, Jombang',
    masterpiece: 'Adabul ‘Alim wal Muta’allim',
    summary:
      'Hadratussyaikh pendiri Nahdlatul Ulama yang menghimpun transmisi sanad hadis Shahih Bukhari–Muslim dari Syaikh Mahfudz at-Tarmasi.',
    portrait: '/images/portrait-ulama-2.jpg',
    href: '/ulama/kh-hasyim-asyari',
  },
];

function normalizeCoverTheme(raw: string | null | undefined): CoverTheme {
  if (raw === 'maroon' || raw === 'navy' || raw === 'leather' || raw === 'gold') {
    return raw;
  }
  return 'emerald';
}

interface BookQueryRow {
  slug: string;
  titleAr: string;
  titleLatin: string;
  authorNameAr: string;
  totalPages: number;
  isCuratedLocal: boolean;
  categoryName: string | null;
  coverTheme: string | null;
}

export async function getHomePageData(): Promise<HomePageData> {
  const siteSettings = await getSiteSettings();
  const bookLimit = Math.min(20, Math.max(4, siteSettings.home.bookSliderLimit));

  const [articles, events, products, countsResult, booksResult] = await Promise.all([
    getPublicWacanaArticles(),
    getPublicEvents(),
    getPublicStoreProducts(),
    Promise.all([
      db.select({ total: count() }).from(maktabahBooks),
      db.select({ total: count() }).from(ulama),
      db.select({ total: count() }).from(manuscripts),
      db.select({ total: count() }).from(posts).where(eq(posts.status, 'published')),
    ]).catch(() => null),
    db
      .select({
        slug: maktabahBooks.slug,
        titleAr: maktabahBooks.titleAr,
        titleLatin: maktabahBooks.titleLatin,
        authorNameAr: maktabahBooks.authorNameAr,
        totalPages: maktabahBooks.totalPages,
        isCuratedLocal: maktabahBooks.isCuratedLocal,
        categoryName: maktabahCategories.nameId,
        coverTheme: maktabahCategories.coverTheme,
      })
      .from(maktabahBooks)
      .leftJoin(maktabahCategories, eq(maktabahBooks.categoryId, maktabahCategories.id))
      .where(eq(maktabahBooks.isPublished, true))
      .orderBy(desc(maktabahBooks.isCuratedLocal), desc(maktabahBooks.totalPages))
      .limit(bookLimit)
      .catch((): BookQueryRow[] => []),
  ]);

  const dbBooksCount = Number(countsResult?.[0]?.[0]?.total ?? 0);
  const dbUlamaCount = Number(countsResult?.[1]?.[0]?.total ?? 0);
  const dbManuscriptsCount = Number(countsResult?.[2]?.[0]?.total ?? 0);

  const featuredBooks: HomeBookCard[] =
    booksResult.length >= 4
      ? booksResult.map((b) => ({
          slug: b.slug,
          titleAr: b.titleAr,
          titleLatin: b.titleLatin,
          authorNameAr: b.authorNameAr,
          categoryName: b.categoryName ?? 'Khazanah Klasik',
          coverTheme: normalizeCoverTheme(b.coverTheme),
          totalPages: b.totalPages,
          isCuratedLocal: b.isCuratedLocal,
        }))
      : [...FALLBACK_HOME_BOOKS];

  return {
    settings: siteSettings.home,
    stats: {
      manuscripts: dbManuscriptsCount > 0 ? dbManuscriptsCount : 12450,
      ulama: dbUlamaCount > 0 ? dbUlamaCount : 1820,
      provinces: 38,
      books: dbBooksCount > 0 ? dbBooksCount : 7939,
    },
    featuredBooks,
    articles: articles.slice(0, 4),
    events: events.slice(0, 3),
    products: products.slice(0, 4),
    timeline: [...DEFAULT_TIMELINE_ERAS],
  };
}
