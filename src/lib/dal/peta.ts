import 'server-only';
import { asc, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import { provinces, regencies, ulama, ulamaSanad, ulamaWorks } from '@/db/schema';
import { normalizeProvinceKey } from '@/lib/geo/province-match';

export interface UlamaMapRecord {
  id: string;
  slug: string;
  fullName: string;
  arabicName: string | null;
  epithet: string | null;
  pesantrenName: string | null;
  provinceKey: string;
  provinceName: string;
  regencyName: string | null;
  century: number | null;
  birthYear: number | null;
  deathYear: number | null;
  hijriSpan: string | null;
  primaryFields: string[];
  worksCount: number;
  portraitKey: string | null;
}

export interface SanadNodeRecord {
  id: string;
  slug: string;
  fullName: string;
  arabicName: string | null;
  epithet: string | null;
  pesantrenName: string | null;
  regionLabel: string;
  century: number | null;
  hijriSpan: string | null;
  primaryFields: string[];
  worksCount: number;
  bioExcerpt: string;
  portraitKey: string | null;
  isHaramain: boolean;
}

export interface SanadEdgeRecord {
  id: string;
  teacherId: string;
  studentId: string;
  sanadField: string;
  sourceNote: string | null;
}

export interface SanadGraphPayload {
  source: 'database' | 'fallback';
  nodes: SanadNodeRecord[];
  edges: SanadEdgeRecord[];
  fields: string[];
}

function stripHtmlShort(html: string): string {
  const plain = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return plain.length > 220 ? `${plain.slice(0, 217)}…` : plain;
}

export async function getUlamaMapData(): Promise<{
  source: 'database' | 'fallback';
  items: UlamaMapRecord[];
  fields: string[];
}> {
  try {
    const [rows, workCounts] = await Promise.all([
      db
        .select({
          id: ulama.id,
          slug: ulama.slug,
          fullName: ulama.fullName,
          arabicName: ulama.arabicName,
          epithet: ulama.epithet,
          pesantrenName: ulama.pesantrenName,
          provinceName: provinces.name,
          regencyName: regencies.name,
          century: ulama.century,
          birthYear: ulama.birthYear,
          deathYear: ulama.deathYear,
          hijriSpan: ulama.hijriSpan,
          primaryFields: ulama.primaryFields,
          portraitKey: ulama.portraitKey,
        })
        .from(ulama)
        .leftJoin(provinces, eq(ulama.provinceId, provinces.id))
        .leftJoin(regencies, eq(ulama.regencyId, regencies.id))
        .orderBy(asc(ulama.century), asc(ulama.fullName)),

      db
        .select({
          ulamaId: ulamaWorks.ulamaId,
          cnt: sql<number>`count(*)::int`,
        })
        .from(ulamaWorks)
        .groupBy(ulamaWorks.ulamaId),
    ]);

    if (rows.length > 0) {
      const worksMap = new Map<string, number>(workCounts.map((w) => [w.ulamaId, w.cnt]));
      const fieldSet = new Set<string>();
      const items: UlamaMapRecord[] = rows.map((r) => {
        const pf = Array.isArray(r.primaryFields) ? r.primaryFields : [];
        for (const f of pf) fieldSet.add(f);
        const provRaw = r.provinceName ?? inferProvinceFromText(r.pesantrenName, r.fullName);
        return {
          id: r.id,
          slug: r.slug,
          fullName: r.fullName,
          arabicName: r.arabicName,
          epithet: r.epithet,
          pesantrenName: r.pesantrenName,
          provinceKey: normalizeProvinceKey(provRaw),
          provinceName: provRaw,
          regencyName: r.regencyName,
          century: r.century ?? (r.deathYear ? Math.ceil(r.deathYear / 100) : null),
          birthYear: r.birthYear,
          deathYear: r.deathYear,
          hijriSpan: r.hijriSpan,
          primaryFields: pf,
          worksCount: worksMap.get(r.id) ?? 0,
          portraitKey: r.portraitKey,
        };
      });

      return {
        source: 'database',
        items,
        fields: Array.from(fieldSet).sort((a, b) => a.localeCompare(b)),
      };
    }
  } catch {
    // Fallback below if DB is unavailable
  }

  return {
    source: 'fallback',
    items: FALLBACK_MAP_ULAMA,
    fields: ['Fikih', 'Hadis', 'Tafsir', 'Tasawuf', 'Nahwu', 'Sejarah'],
  };
}

function inferProvinceFromText(pesantren: string | null, name: string): string {
  const hay = `${pesantren ?? ''} ${name}`.toLowerCase();
  if (hay.includes('banten') || hay.includes('bantani') || hay.includes('tanara')) return 'Banten';
  if (hay.includes('jombang') || hay.includes('tebuireng') || hay.includes('tarmas') || hay.includes('pacitan') || hay.includes('bangkalan') || hay.includes('kholil') || hay.includes('lirboyo') || hay.includes('kediri') || hay.includes('lasem')) return 'Jawa Timur';
  if (hay.includes('semarang') || hay.includes('darat') || hay.includes('kudus') || hay.includes('rembang') || hay.includes('demak')) return 'Jawa Tengah';
  if (hay.includes('cirebon') || hay.includes('garut') || hay.includes('tasik') || hay.includes('jabar') || hay.includes('bandung')) return 'Jawa Barat';
  if (hay.includes('banjar') || hay.includes('martapura') || hay.includes('kalampayan')) return 'Kalimantan Selatan';
  if (hay.includes('aceh') || hay.includes('singkil') || hay.includes('fansuri') || hay.includes('raniri')) return 'Aceh';
  if (hay.includes('padang') || hay.includes('minang') || hay.includes('khatib')) return 'Sumatera Barat';
  if (hay.includes('palembang')) return 'Sumatera Selatan';
  if (hay.includes('makassar') || hay.includes('bugis') || hay.includes('wajo')) return 'Sulawesi Selatan';
  if (hay.includes('lombok')) return 'Nusa Tenggara Barat';
  if (hay.includes('jakarta') || hay.includes('betawi')) return 'DKI Jakarta';
  return 'Jawa Timur';
}

const FALLBACK_MAP_ULAMA: UlamaMapRecord[] = [
  {
    id: 'fb-raniri',
    slug: 'nuruddin-ar-raniri',
    fullName: 'Syaikh Nuruddin ar-Raniri',
    arabicName: 'الشيخ نور الدين الرانيري',
    epithet: 'Mufti Kesultanan Aceh',
    pesantrenName: 'Banda Aceh',
    provinceKey: 'ACEH',
    provinceName: 'Aceh',
    regencyName: 'Kota Banda Aceh',
    century: 17,
    birthYear: null,
    deathYear: 1658,
    hijriSpan: 'w. 1068 H',
    primaryFields: ['Fikih', 'Tasawuf', 'Sejarah'],
    worksCount: 4,
    portraitKey: null,
  },
  {
    id: 'fb-sinkili',
    slug: 'abdurrauf-as-sinkili',
    fullName: 'Syaikh Abdurrauf as-Sinkili',
    arabicName: 'الشيخ عبد الرؤوف السنكيلي',
    epithet: 'Syiah Kuala',
    pesantrenName: 'Aceh Darussalam',
    provinceKey: 'ACEH',
    provinceName: 'Aceh',
    regencyName: 'Aceh Singkil',
    century: 17,
    birthYear: 1615,
    deathYear: 1693,
    hijriSpan: '1024–1105 H',
    primaryFields: ['Tafsir', 'Tasawuf', 'Fikih'],
    worksCount: 5,
    portraitKey: null,
  },
  {
    id: 'fb-banjari',
    slug: 'syaikh-arsyad-al-banjari',
    fullName: 'Syaikh Muhammad Arsyad al-Banjari',
    arabicName: 'الشيخ محمد أرشد البنجري',
    epithet: 'Datu Kalampayan',
    pesantrenName: 'Martapura, Banjar',
    provinceKey: 'KALIMANTAN SELATAN',
    provinceName: 'Kalimantan Selatan',
    regencyName: 'Kab. Banjar',
    century: 18,
    birthYear: 1710,
    deathYear: 1812,
    hijriSpan: '1122–1227 H',
    primaryFields: ['Fikih', 'Tasawuf'],
    worksCount: 6,
    portraitKey: null,
  },
  {
    id: 'fb-nawawi',
    slug: 'syaikh-nawawi-al-bantani',
    fullName: 'Syaikh Nawawi al-Bantani',
    arabicName: 'الشيخ محمد نووي الجاوي البنتني',
    epithet: 'Sayyid Ulama al-Hijaz',
    pesantrenName: 'Tanara, Banten',
    provinceKey: 'BANTEN',
    provinceName: 'Banten',
    regencyName: 'Kab. Serang',
    century: 19,
    birthYear: 1813,
    deathYear: 1897,
    hijriSpan: '1230–1314 H',
    primaryFields: ['Fikih', 'Tafsir', 'Tasawuf'],
    worksCount: 18,
    portraitKey: null,
  },
  {
    id: 'fb-sholeh',
    slug: 'kh-sholeh-darat',
    fullName: 'KH. Sholeh Darat as-Samarani',
    arabicName: 'الشيخ صالح دارت السماراني',
    epithet: 'Mahaguru Pegon Jawa',
    pesantrenName: 'Darat, Semarang',
    provinceKey: 'JAWA TENGAH',
    provinceName: 'Jawa Tengah',
    regencyName: 'Kota Semarang',
    century: 19,
    birthYear: 1820,
    deathYear: 1903,
    hijriSpan: '1235–1321 H',
    primaryFields: ['Tafsir', 'Fikih', 'Tasawuf'],
    worksCount: 9,
    portraitKey: null,
  },
  {
    id: 'fb-tarmasi',
    slug: 'syaikh-mahfudz-at-tarmasi',
    fullName: 'Syaikh Mahfudz at-Tarmasi',
    arabicName: 'الشيخ محمد محفوظ الترمسي',
    epithet: 'Musnid ad-Dunya',
    pesantrenName: 'Tremas, Pacitan',
    provinceKey: 'JAWA TIMUR',
    provinceName: 'Jawa Timur',
    regencyName: 'Kab. Pacitan',
    century: 20,
    birthYear: 1868,
    deathYear: 1920,
    hijriSpan: '1285–1338 H',
    primaryFields: ['Hadis', 'Fikih'],
    worksCount: 12,
    portraitKey: null,
  },
  {
    id: 'fb-hasyim',
    slug: 'kh-hasyim-asyari',
    fullName: 'Hadratussyaikh KH. Hasyim Asy’ari',
    arabicName: 'الشيخ هاشم أشعري',
    epithet: 'Pendiri PP. Tebuireng',
    pesantrenName: 'PP. Tebuireng, Jombang',
    provinceKey: 'JAWA TIMUR',
    provinceName: 'Jawa Timur',
    regencyName: 'Kab. Jombang',
    century: 20,
    birthYear: 1871,
    deathYear: 1947,
    hijriSpan: '1287–1366 H',
    primaryFields: ['Hadis', 'Fikih', 'Tasawuf'],
    worksCount: 10,
    portraitKey: null,
  },
  {
    id: 'fb-minangkabawi',
    slug: 'syaikh-ahmad-khatib-al-minangkabawi',
    fullName: 'Syaikh Ahmad Khatib al-Minangkabawi',
    arabicName: 'الشيخ أحمد خطيب المنكباوي',
    epithet: 'Imam & Khatib Masjidil Haram',
    pesantrenName: 'Agam, Minangkabau',
    provinceKey: 'SUMATERA BARAT',
    provinceName: 'Sumatera Barat',
    regencyName: 'Kab. Agam',
    century: 20,
    birthYear: 1860,
    deathYear: 1916,
    hijriSpan: '1276–1334 H',
    primaryFields: ['Fikih', 'Nahwu'],
    worksCount: 8,
    portraitKey: null,
  },
];

const FALLBACK_SANAD_NODES: SanadNodeRecord[] = [
  {
    id: 'sn-zaini',
    slug: 'sayyid-ahmad-zaini-dahlan',
    fullName: 'Sayyid Ahmad Zaini Dahlan',
    arabicName: 'السيد أحمد زيني دحلان',
    epithet: 'Mufti Syafi’iyah Makkah',
    pesantrenName: 'Masjidil Haram, Makkah',
    regionLabel: 'Makkah al-Mukarramah',
    century: 19,
    hijriSpan: '1232–1304 H',
    primaryFields: ['Fikih', 'Hadis', 'Sejarah'],
    worksCount: 15,
    bioExcerpt: 'Mufti mazhab Syafi’i di Makkah al-Mukarramah, poros sanad utama para ulama Jawi abad ke-19.',
    portraitKey: null,
    isHaramain: true,
  },
  {
    id: 'sn-sayyid-bakri',
    slug: 'sayyid-abu-bakr-syatha',
    fullName: 'Sayyid Abu Bakr Syatha ad-Dimyathi',
    arabicName: 'السيد أبو بكر شطا الدمياطي',
    epithet: 'Pengarang I’anatuth Thalibin',
    pesantrenName: 'Masjidil Haram, Makkah',
    regionLabel: 'Makkah al-Mukarramah',
    century: 19,
    hijriSpan: '1266–1310 H',
    primaryFields: ['Fikih', 'Tasawuf'],
    worksCount: 6,
    bioExcerpt: 'Ulama besar Haramain pengarang I’anatuth Thalibin, guru langsung para tokoh pesantren Nusantara.',
    portraitKey: null,
    isHaramain: true,
  },
  {
    id: 'sn-nawawi',
    slug: 'syaikh-nawawi-al-bantani',
    fullName: 'Syaikh Nawawi al-Bantani',
    arabicName: 'الشيخ محمد نووي الجاوي البنتني',
    epithet: 'Sayyid Ulama al-Hijaz',
    pesantrenName: 'Tanara, Banten / Makkah',
    regionLabel: 'Banten · Makkah',
    century: 19,
    hijriSpan: '1230–1314 H',
    primaryFields: ['Fikih', 'Tafsir', 'Tasawuf'],
    worksCount: 18,
    bioExcerpt: 'Penulis lebih dari seratus kitab klasik yang menjadi kurikulum inti pesantren Nusantara.',
    portraitKey: null,
    isHaramain: false,
  },
  {
    id: 'sn-khatib-sambas',
    slug: 'syaikh-ahmad-khatib-sambas',
    fullName: 'Syaikh Ahmad Khatib Sambas',
    arabicName: 'الشيخ أحمد خطيب سنباس',
    epithet: 'Muassis Qadiriyah wa Naqsyabandiyah',
    pesantrenName: 'Sambas / Makkah',
    regionLabel: 'Kalimantan Barat · Makkah',
    century: 19,
    hijriSpan: '1217–1292 H',
    primaryFields: ['Tasawuf', 'Fikih'],
    worksCount: 3,
    bioExcerpt: 'Pemersatu tarekat Qadiriyah dan Naqsyabandiyah yang menyebar luas di pesantren Jawa dan Kalimantan.',
    portraitKey: null,
    isHaramain: false,
  },
  {
    id: 'sn-kholil',
    slug: 'syaikhona-kholil-bangkalan',
    fullName: 'Syaikhona Muhammad Kholil Bangkalan',
    arabicName: 'الشيخ محمد خليل بنكلان',
    epithet: 'Mahaguru Pesantren Jawa',
    pesantrenName: 'Bangkalan, Madura',
    regionLabel: 'Jawa Timur',
    century: 20,
    hijriSpan: '1251–1343 H',
    primaryFields: ['Nahwu', 'Fikih', 'Tasawuf'],
    worksCount: 4,
    bioExcerpt: 'Guru para pendiri pesantren besar abad ke-20 di seluruh Jawa dan Madura.',
    portraitKey: null,
    isHaramain: false,
  },
  {
    id: 'sn-mahfudz',
    slug: 'syaikh-mahfudz-at-tarmasi',
    fullName: 'Syaikh Mahfudz at-Tarmasi',
    arabicName: 'الشيخ محمد محفوظ الترمسي',
    epithet: 'Musnid ad-Dunya',
    pesantrenName: 'Tremas, Pacitan / Makkah',
    regionLabel: 'Jawa Timur · Makkah',
    century: 20,
    hijriSpan: '1285–1338 H',
    primaryFields: ['Hadis', 'Fikih', 'Qira’at'],
    worksCount: 12,
    bioExcerpt: 'Penghubung utama sanad Shahih al-Bukhari dan Qira’at Sab’ah bagi ulama Nusantara.',
    portraitKey: null,
    isHaramain: false,
  },
  {
    id: 'sn-sholeh',
    slug: 'kh-sholeh-darat',
    fullName: 'KH. Sholeh Darat as-Samarani',
    arabicName: 'الشيخ صالح دارت السماراني',
    epithet: 'Mahaguru Pegon Jawa',
    pesantrenName: 'Darat, Semarang',
    regionLabel: 'Jawa Tengah',
    century: 19,
    hijriSpan: '1235–1321 H',
    primaryFields: ['Tafsir', 'Fikih', 'Tasawuf'],
    worksCount: 9,
    bioExcerpt: 'Pelopor tafsir dan kitab fikih beraksara Pegon agar ilmu turats akrab bagi masyarakat Jawa.',
    portraitKey: null,
    isHaramain: false,
  },
  {
    id: 'sn-hasyim',
    slug: 'kh-hasyim-asyari',
    fullName: 'KH. Hasyim Asy’ari',
    arabicName: 'الشيخ محمد هاشم أشعري',
    epithet: 'Hadratussyaikh Tebuireng',
    pesantrenName: 'PP. Tebuireng, Jombang',
    regionLabel: 'Jawa Timur',
    century: 20,
    hijriSpan: '1287–1366 H',
    primaryFields: ['Hadis', 'Fikih', 'Tasawuf'],
    worksCount: 10,
    bioExcerpt: 'Penerima ijazah langsung Shahih al-Bukhari dari Syaikh Mahfudz at-Tarmasi dan poros pesantren modern.',
    portraitKey: null,
    isHaramain: false,
  },
  {
    id: 'sn-abdul-karim',
    slug: 'kh-abdul-karim-lirboyo',
    fullName: 'KH. Abdul Karim Lirboyo',
    arabicName: 'الشيخ عبد الكريم لربايا',
    epithet: 'Pendiri PP. Lirboyo',
    pesantrenName: 'PP. Lirboyo, Kediri',
    regionLabel: 'Jawa Timur',
    century: 20,
    hijriSpan: '1273–1373 H',
    primaryFields: ['Fikih', 'Nahwu', 'Tasawuf'],
    worksCount: 3,
    bioExcerpt: 'Murid Syaikhona Kholil & KH. Hasyim Asy’ari yang melahirkan jaringan pesantren salaf Kediri.',
    portraitKey: null,
    isHaramain: false,
  },
  {
    id: 'sn-ihsan',
    slug: 'syaikh-ihsan-jampes',
    fullName: 'Syaikh Ihsan Jampes',
    arabicName: 'الشيخ إحسان جمبس الكديري',
    epithet: 'Pengarang Siraj ath-Thalibin',
    pesantrenName: 'PP. Jampes, Kediri',
    regionLabel: 'Jawa Timur',
    century: 20,
    hijriSpan: '1319–1372 H',
    primaryFields: ['Tasawuf', 'Fikih'],
    worksCount: 4,
    bioExcerpt: 'Penulis syarah agung atas Minhajul Abidin karya Imam al-Ghazali yang diakui di al-Azhar.',
    portraitKey: null,
    isHaramain: false,
  },
];

const FALLBACK_SANAD_EDGES: SanadEdgeRecord[] = [
  { id: 'se-1', teacherId: 'sn-zaini', studentId: 'sn-nawawi', sanadField: 'Fikih', sourceNote: 'Ijazah Syafi’iyah di Masjidil Haram' },
  { id: 'se-2', teacherId: 'sn-zaini', studentId: 'sn-sayyid-bakri', sanadField: 'Fikih', sourceNote: 'Talaqqi langsung di Makkah' },
  { id: 'se-3', teacherId: 'sn-sayyid-bakri', studentId: 'sn-mahfudz', sanadField: 'Hadis', sourceNote: 'Kifayatul Mustafid' },
  { id: 'se-4', teacherId: 'sn-nawawi', studentId: 'sn-kholil', sanadField: 'Fikih', sourceNote: 'Sanad kitab-kitab Syafi’iyah' },
  { id: 'se-5', teacherId: 'sn-nawawi', studentId: 'sn-sholeh', sanadField: 'Tafsir', sourceNote: 'Sanad Tafsir & Tasawuf' },
  { id: 'se-6', teacherId: 'sn-nawawi', studentId: 'sn-hasyim', sanadField: 'Fikih', sourceNote: 'Halaqah Masjidil Haram' },
  { id: 'se-7', teacherId: 'sn-khatib-sambas', studentId: 'sn-nawawi', sanadField: 'Tasawuf', sourceNote: 'Fathul Arifin' },
  { id: 'se-8', teacherId: 'sn-kholil', studentId: 'sn-hasyim', sanadField: 'Nahwu', sourceNote: 'Bangkalan – Tebuireng' },
  { id: 'se-9', teacherId: 'sn-kholil', studentId: 'sn-abdul-karim', sanadField: 'Fikih', sourceNote: 'Sanad Pesantren Salaf' },
  { id: 'se-10', teacherId: 'sn-mahfudz', studentId: 'sn-hasyim', sanadField: 'Hadis', sourceNote: 'Ijazah Shahih al-Bukhari' },
  { id: 'se-11', teacherId: 'sn-hasyim', studentId: 'sn-ihsan', sanadField: 'Tasawuf', sourceNote: 'Jaringan Kediri – Jombang' },
  { id: 'se-12', teacherId: 'sn-abdul-karim', studentId: 'sn-ihsan', sanadField: 'Fikih', sourceNote: 'Sanad Pesantren Kediri' },
];

export async function getSanadGraphData(): Promise<SanadGraphPayload> {
  try {
    const [ulamaRows, edgeRows, workCounts] = await Promise.all([
      db
        .select({
          id: ulama.id,
          slug: ulama.slug,
          fullName: ulama.fullName,
          arabicName: ulama.arabicName,
          epithet: ulama.epithet,
          pesantrenName: ulama.pesantrenName,
          provinceName: provinces.name,
          century: ulama.century,
          hijriSpan: ulama.hijriSpan,
          primaryFields: ulama.primaryFields,
          bioHtml: ulama.bioHtml,
          portraitKey: ulama.portraitKey,
        })
        .from(ulama)
        .leftJoin(provinces, eq(ulama.provinceId, provinces.id))
        .orderBy(asc(ulama.century), asc(ulama.fullName)),

      db.select().from(ulamaSanad),

      db
        .select({
          ulamaId: ulamaWorks.ulamaId,
          cnt: sql<number>`count(*)::int`,
        })
        .from(ulamaWorks)
        .groupBy(ulamaWorks.ulamaId),
    ]);

    if (ulamaRows.length >= 2 && edgeRows.length >= 1) {
      const worksMap = new Map<string, number>(workCounts.map((w) => [w.ulamaId, w.cnt]));
      const fieldSet = new Set<string>();
      for (const e of edgeRows) fieldSet.add(e.sanadField);

      const nodes: SanadNodeRecord[] = ulamaRows.map((u) => {
        const hay = `${u.pesantrenName ?? ''} ${u.provinceName ?? ''} ${u.fullName}`.toLowerCase();
        return {
          id: u.id,
          slug: u.slug,
          fullName: u.fullName,
          arabicName: u.arabicName,
          epithet: u.epithet,
          pesantrenName: u.pesantrenName,
          regionLabel: u.provinceName ?? (hay.includes('makkah') || hay.includes('haram') ? 'Makkah al-Mukarramah' : 'Nusantara'),
          century: u.century,
          hijriSpan: u.hijriSpan,
          primaryFields: Array.isArray(u.primaryFields) ? u.primaryFields : [],
          worksCount: worksMap.get(u.id) ?? 0,
          bioExcerpt: stripHtmlShort(u.bioHtml),
          portraitKey: u.portraitKey,
          isHaramain: hay.includes('makkah') || hay.includes('madinah') || hay.includes('hijaz') || hay.includes('haram'),
        };
      });

      const nodeIds = new Set(nodes.map((n) => n.id));
      const edges: SanadEdgeRecord[] = edgeRows
        .filter((e) => nodeIds.has(e.teacherUlamaId) && nodeIds.has(e.studentUlamaId))
        .map((e) => ({
          id: e.id,
          teacherId: e.teacherUlamaId,
          studentId: e.studentUlamaId,
          sanadField: e.sanadField,
          sourceNote: e.sourceNote,
        }));

      if (edges.length > 0) {
        return {
          source: 'database',
          nodes,
          edges,
          fields: Array.from(fieldSet).sort((a, b) => a.localeCompare(b)),
        };
      }
    }
  } catch {
    // Fallback below if DB is unavailable
  }

  return {
    source: 'fallback',
    nodes: FALLBACK_SANAD_NODES,
    edges: FALLBACK_SANAD_EDGES,
    fields: ['Fikih', 'Hadis', 'Tasawuf', 'Tafsir', 'Nahwu', 'Sejarah'],
  };
}
