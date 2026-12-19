export type WacanaCategory = 'artikel' | 'berita' | 'resensi' | 'kajian_sanad';

export interface WacanaArticle {
  slug: string;
  category: WacanaCategory;
  categoryLabel: string;
  title: string;
  excerpt: string;
  authorName: string;
  authorRole: string;
  authorPortrait: string;
  publishedAt: string;
  publishedLabel: string;
  readMinutes: number;
  imagePath: string;
  arabicQuote: string;
  arabicQuoteTranslation: string;
  sections: readonly { id: string; heading: string; paragraphs: readonly string[] }[];
  featured?: boolean;
  rating?: string;
}

export const WACANA_ARTICLES: readonly WacanaArticle[] = [
  {
    slug: 'kasyifatus-saja',
    category: 'resensi',
    categoryLabel: 'Resensi Kitab',
    title: 'Menelusuri Sanad Keilmuan Syaikh Nawawi al-Bantani dalam Naskah Kasyifatus Saja',
    excerpt:
      'Kajian mendalam atas naskah syarah Safinatun Naja yang menjadi rujukan fikih utama di Asia Tenggara hingga Haramain pada abad ke-19.',
    authorName: 'KH. Zulfa Mustofa',
    authorRole: 'Ketua Dewan Penasihat · Pakar Sanad Nusantara',
    authorPortrait: '/images/portrait-ulama-1.jpg',
    publishedAt: '2026-12-19',
    publishedLabel: '19 Des 2026',
    readMinutes: 8,
    imagePath: '/images/hero-manuscript.jpg',
    arabicQuote: 'اَلْعِلْمُ نُوْرٌ يَقْذِفُهُ اللّٰهُ فِي قَلْبِ مَنْ يَشَاءُ مِنْ عِبَادِهِ الصَّالِحِيْنَ',
    arabicQuoteTranslation:
      'Ilmu adalah cahaya yang Allah limpahkan ke dalam hati hamba-hamba-Nya yang saleh.',
    featured: true,
    rating: '5.0 / 5.0',
    sections: [
      {
        id: 'struktur',
        heading: '1. Struktur Syarah & Keunggulan Pedagogis',
        paragraphs: [
          'Kitab Kasyifatus Saja fi Syarhi Safinatin Naja merupakan salah satu karya fikih Syafi’iyah paling berpengaruh di dunia pesantren Nusantara. Ditulis di Makkah oleh Syaikh Muhammad Nawawi al-Bantani (1813–1897 M), syarah ini tidak sekadar menjelaskan matan Safinatun Naja, melainkan merangkum tradisi pengajaran Haramain yang ramah bagi penuntut ilmu pemula.',
          'Pada bagian thaharah dan shalat, beliau menyertakan cabang masalah (tafri’at) yang relevan dengan kehidupan masyarakat Nusantara tanpa membebani pembaca dengan perdebatan panjang.',
        ],
      },
      {
        id: 'varian',
        heading: '2. Varian Naskah & Jaringan Salinan',
        paragraphs: [
          'Dari inventarisasi Nahdlatut Turats, ditemukan sedikitnya 18 salinan cetakan batu (lithograph) dan manuskrip bercatatan tepi berbahasa Pegon Jawa dan Melayu Jawi yang tersebar dari Banten, Cirebon, Tremas, hingga Martapura.',
        ],
      },
    ],
  },
  {
    slug: 'sabilal-muhtadin',
    category: 'artikel',
    categoryLabel: 'Artikel · Filologi',
    title: 'Filologi & Kritik Teks: Melacak Varian Salinan Kitab Sabilal Muhtadin',
    excerpt:
      'Perbandingan filologis empat manuskrip Melayu Jawi karya Syekh Muhammad Arsyad al-Banjari dari Martapura hingga Sumatra.',
    authorName: 'Dr. Zainul Milal',
    authorRole: 'Peneliti Senior Filologi Nusantara',
    authorPortrait: '/images/portrait-ulama-3.jpg',
    publishedAt: '2026-12-14',
    publishedLabel: '14 Des 2026',
    readMinutes: 6,
    imagePath: '/images/card-kitab.jpg',
    arabicQuote: 'سَبِيْلُ الْمُهْتَدِيْنَ لِلتَّفَقُّهِ فِي أَمْرِ الدِّيْنِ',
    arabicQuoteTranslation:
      'Jalan orang-orang yang mendapat petunjuk dalam mendalami urusan agama.',
    sections: [
      {
        id: 'konteks',
        heading: '1. Tradisi Penyalinan Melayu Jawi',
        paragraphs: [
          'Perbandingan filologis atas empat salinan manuskrip Sabilal Muhtadin menunjukkan kekayaan tradisi penyalinan Melayu Jawi di Kalimantan, Sumatra, dan Semenanjung Melayu.',
        ],
      },
    ],
  },
  {
    slug: 'festival-cirebon',
    category: 'berita',
    categoryLabel: 'Berita Utama',
    title: 'Nahdlatut Turats Selenggarakan Festival Manuskrip Nusantara ke-4 di Cirebon',
    excerpt:
      'Ratusan filolog, pengasuh pesantren, dan pegiat literasi klasik berkumpul dalam pameran naskah kuno dan workshop konservasi.',
    authorName: 'Redaksi Nahdlatut Turats',
    authorRole: 'Tim Liputan & Dokumentasi',
    authorPortrait: '/images/portrait-ulama-2.jpg',
    publishedAt: '2026-12-18',
    publishedLabel: '18 Des 2026',
    readMinutes: 4,
    imagePath: '/images/hero-manuscript.jpg',
    arabicQuote: 'حِفْظُ التُّرَاثِ حِفْظُ الْهُوِيَّةِ وَالْعِلْمِ',
    arabicQuoteTranslation: 'Merawat warisan keilmuan adalah merawat jati diri dan peradaban ilmu.',
    sections: [
      {
        id: 'laporan',
        heading: '1. Rangkaian Acara & Kolaborasi Pesantren',
        paragraphs: [
          'Festival Manuskrip Nusantara ke-4 di Cirebon menghadirkan pameran 80 naskah pilihan, sesi klinik restorasi kertas dluwang, dan bazar kitab edisi kritis.',
        ],
      },
    ],
  },
  {
    slug: 'jejak-mahfudz',
    category: 'kajian_sanad',
    categoryLabel: 'Kajian Sanad',
    title: 'Jejak Syekh Mahfudz at-Tarmasi dalam Tradisi Hadis Nusantara',
    excerpt:
      'Menelusuri mata rantai emas transmisi Shahih al-Bukhari dari Musnid al-Dunya asal Tremas, Pacitan ke pesantren se-Indonesia.',
    authorName: 'KH. Abdul Aziz',
    authorRole: 'Peneliti Sanad & Musthalah Hadis',
    authorPortrait: '/images/portrait-ulama-2.jpg',
    publishedAt: '2026-12-12',
    publishedLabel: '12 Des 2026',
    readMinutes: 9,
    imagePath: '/images/portrait-ulama-2.jpg',
    arabicQuote: 'الْإِسْنَادُ مِنَ الدِّيْنِ وَلَوْلَا الْإِسْنَادُ لَقَالَ مَنْ شَاءَ مَا شَاءَ',
    arabicQuoteTranslation:
      'Sanad adalah bagian dari agama; tanpa sanad, siapa pun bisa berkata sesuka hatinya.',
    sections: [
      {
        id: 'sanad',
        heading: '1. Kifayatul Mustafid & Jaringan Murid',
        paragraphs: [
          'Sebagai Musnid al-Dunya dari Tremas, Pacitan, Syekh Mahfudz at-Tarmasi menjadi jembatan utama sanad hadis ke hampir seluruh pesantren besar di Indonesia pada abad ke-20.',
        ],
      },
    ],
  },
];

export function getWacanaBySlug(slug: string): WacanaArticle | undefined {
  return WACANA_ARTICLES.find((item) => item.slug === slug);
}

export interface UlamaProfile {
  slug: string;
  fullName: string;
  arabicName: string;
  epithet: string;
  yearsLabel: string;
  birthYear: number;
  deathYear: number;
  province: string;
  regency: string;
  district: string;
  pesantren: string;
  fields: readonly string[];
  portrait: string;
  summary: string;
  works: readonly { title: string; note: string; tag: string }[];
  teachers: readonly { name: string; origin: string }[];
  students: readonly { name: string; origin: string }[];
  timeline: readonly { year: string; event: string }[];
}

export const ULAMA_PROFILES: readonly UlamaProfile[] = [
  {
    slug: 'kh-hasyim-asyari',
    fullName: 'Hadratusy Syaikh KH. M. Hasyim Asy’ari',
    arabicName: 'الشيخ محمد هاشم أشعري',
    epithet: 'Rais Akbar NU · Pendiri PP. Tebuireng',
    yearsLabel: '1871 – 1947 M',
    birthYear: 1871,
    deathYear: 1947,
    province: 'Jawa Timur',
    regency: 'Jombang',
    district: 'Diwek',
    pesantren: 'PP. Tebuireng',
    fields: ['Hadis', 'Fikih', 'Pendidikan'],
    portrait: '/images/portrait-ulama-2.jpg',
    summary:
      'Ulama besar pendiri Pondok Pesantren Tebuireng dan pemrakarsa Nahdlatul Ulama yang menjadi poros sanad Shahih al-Bukhari di Indonesia.',
    works: [
      { title: 'Adabul ‘Alim wal Muta’allim', note: 'Etika guru dan murid dalam tradisi pesantren.', tag: '1334 H' },
      { title: 'Risalah Ahlis Sunnah wal Jama’ah', note: 'Prinsip aqidah dan tradisi Nusantara.', tag: '24 Manuskrip' },
      { title: 'At-Tibyan fi al-Nahyi', note: 'Adab persaudaraan dan silaturahmi umat.', tag: 'Pegon & Arab' },
    ],
    teachers: [
      { name: 'Syaikh Mahfudz at-Tarmasi', origin: 'Makkah · Sanad Hadis' },
      { name: 'Syaikhona Kholil Bangkalan', origin: 'Madura · Nahwu & Fikih' },
      { name: 'Syaikh Nawawi al-Bantani', origin: 'Banten · Makkah' },
    ],
    students: [
      { name: 'KH. Wahab Hasbullah', origin: 'Jombang' },
      { name: 'KH. Bisri Syansuri', origin: 'Denanyar' },
      { name: 'KH. R. As’ad Syamsul Arifin', origin: 'Situbondo' },
      { name: 'KH. Mahrus Aly', origin: 'Lirboyo' },
    ],
    timeline: [
      { year: '1871', event: 'Lahir di Gedang, Jombang, Jawa Timur.' },
      { year: '1892', event: 'Rihlah ilmiah ke Haramain (Makkah).' },
      { year: '1899', event: 'Mendirikan Pondok Pesantren Tebuireng.' },
      { year: '1926', event: 'Memprakarsai berdirinya Nahdlatul Ulama.' },
      { year: '1947', event: 'Wafat di Tebuireng, Jombang.' },
    ],
  },
  {
    slug: 'syaikh-nawawi-al-bantani',
    fullName: 'Syaikh Nawawi al-Bantani',
    arabicName: 'الشيخ محمد نووي البنتني',
    epithet: 'Sayyid ‘Ulama al-Hijaz',
    yearsLabel: '1813 – 1897 M',
    birthYear: 1813,
    deathYear: 1897,
    province: 'Banten',
    regency: 'Serang',
    district: 'Tanara',
    pesantren: 'Tanara & Masjidil Haram',
    fields: ['Fikih', 'Tafsir', 'Tasawuf'],
    portrait: '/images/portrait-ulama-1.jpg',
    summary:
      'Mahaguru ulama Nusantara di Masjidil Haram Makkah, penulis lebih dari seratus kitab rujukan di Asia Tenggara dan Timur Tengah.',
    works: [
      { title: 'Tafsir Marah Labid', note: 'Tafsir al-Munir 2 jilid.', tag: 'Tafsir' },
      { title: 'Kasyifatus Saja', note: 'Syarah Safinatun Naja.', tag: 'Fikih' },
      { title: 'Nihayatuz Zain', note: 'Fikih Syafi’iyah.', tag: 'Fikih' },
    ],
    teachers: [
      { name: 'Syaikh Ahmad Khatib Sambas', origin: 'Kalimantan Barat · Makkah' },
      { name: 'Syaikh Ahmad Zaini Dahlan', origin: 'Makkah' },
    ],
    students: [
      { name: 'KH. Hasyim Asy’ari', origin: 'Jombang' },
      { name: 'Syaikhona Kholil Bangkalan', origin: 'Madura' },
      { name: 'KH. Sholeh Darat', origin: 'Semarang' },
    ],
    timeline: [
      { year: '1813', event: 'Lahir di Tanara, Serang, Banten.' },
      { year: '1828', event: 'Menunaikan haji & bermukim menuntut ilmu di Makkah.' },
      { year: '1897', event: 'Wafat dan dimakamkan di Ma’la, Makkah.' },
    ],
  },
  {
    slug: 'syaikh-mahfudz-at-tarmasi',
    fullName: 'Syaikh Mahfudz at-Tarmasi',
    arabicName: 'الشيخ محمد محفوظ الترمسي',
    epithet: 'Musnid al-Dunya · Guru Besar Hadis',
    yearsLabel: '1868 – 1920 M',
    birthYear: 1868,
    deathYear: 1920,
    province: 'Jawa Timur',
    regency: 'Pacitan',
    district: 'Arjosari',
    pesantren: 'PP. Tremas',
    fields: ['Hadis', 'Fikih', 'Qiraat'],
    portrait: '/images/portrait-ulama-2.jpg',
    summary:
      'Ulama asal Tremas, Pacitan yang menjadi pemegang sanad hadis tertinggi (Musnid al-Dunya) di Masjidil Haram Makkah.',
    works: [
      { title: 'Manhaj Dzawin Nadzar', note: 'Syarah Alfiyah as-Suyuthi (Musthalah Hadis).', tag: 'Hadis' },
      { title: 'Mauhibah Dzi al-Fadhl', note: 'Hasyiyah 4 jilid fikih Syafi’i.', tag: 'Fikih' },
    ],
    teachers: [{ name: 'Syaikh Abu Bakar Syatha', origin: 'Makkah' }],
    students: [
      { name: 'KH. Hasyim Asy’ari', origin: 'Jombang' },
      { name: 'KH. Wahab Hasbullah', origin: 'Jombang' },
    ],
    timeline: [
      { year: '1868', event: 'Lahir di Tremas, Pacitan, Jawa Timur.' },
      { year: '1920', event: 'Wafat di Makkah al-Mukarramah.' },
    ],
  },
  {
    slug: 'syaikhona-kholil-bangkalan',
    fullName: 'Syaikhona Kholil Bangkalan',
    arabicName: 'الشيخ محمد خليل البنكلاني',
    epithet: 'Guru Para Ulama Nusantara',
    yearsLabel: '1820 – 1925 M',
    birthYear: 1820,
    deathYear: 1925,
    province: 'Jawa Timur',
    regency: 'Bangkalan',
    district: 'Bangkalan',
    pesantren: 'PP. Demangan',
    fields: ['Nahwu', 'Fikih', 'Tasawuf'],
    portrait: '/images/portrait-ulama-3.jpg',
    summary:
      'Poros keilmuan Madura dan guru spiritual para pendiri pesantren besar di Jawa pada akhir abad ke-19 dan awal abad ke-20.',
    works: [{ title: 'As-Silah fi Bayani al-Nikah', note: 'Kajian fikih munakahat.', tag: 'Fikih' }],
    teachers: [{ name: 'Syaikh Nawawi al-Bantani', origin: 'Banten · Makkah' }],
    students: [
      { name: 'KH. Hasyim Asy’ari', origin: 'Jombang' },
      { name: 'KH. Abdul Karim', origin: 'Lirboyo' },
    ],
    timeline: [
      { year: '1820', event: 'Lahir di Bangkalan, Madura.' },
      { year: '1925', event: 'Wafat di Martajasah, Bangkalan.' },
    ],
  },
  {
    slug: 'kh-sholeh-darat',
    fullName: 'KH. Sholeh Darat as-Samarani',
    arabicName: 'الشيخ محمد صالح دارت السماراني',
    epithet: 'Mufassir Pegon Jawa',
    yearsLabel: '1820 – 1903 M',
    birthYear: 1820,
    deathYear: 1903,
    province: 'Jawa Tengah',
    regency: 'Semarang',
    district: 'Semarang Utara',
    pesantren: 'PP. Darat',
    fields: ['Tafsir', 'Tasawuf', 'Fikih'],
    portrait: '/images/portrait-ulama-3.jpg',
    summary:
      'Pelopor penulisan tafsir al-Qur’an dan kitab fikih-tasawuf berbahasa Jawa aksara Pegon sehingga mudah dipahami masyarakat luas.',
    works: [
      { title: 'Faidhur Rahman', note: 'Tafsir al-Qur’an Pegon Jawa pertama.', tag: 'Tafsir' },
      { title: 'Majmu’at Syari’at', note: 'Fikih praktis berbahasa Jawa.', tag: 'Pegon' },
    ],
    teachers: [{ name: 'Syaikh Nawawi al-Bantani', origin: 'Banten · Makkah' }],
    students: [{ name: 'KH. Hasyim Asy’ari', origin: 'Jombang' }],
    timeline: [
      { year: '1820', event: 'Lahir di Jepara / pesisir utara Jawa.' },
      { year: '1903', event: 'Wafat di Semarang, Jawa Tengah.' },
    ],
  },
];

export interface UlamaFilterCriteria {
  province?: string;
  regency?: string;
  district?: string;
  field?: string;
  query?: string;
}

export function filterUlamaProfiles(
  profiles: readonly UlamaProfile[],
  criteria: UlamaFilterCriteria,
): UlamaProfile[] {
  const normalizedQuery = criteria.query?.trim().toLowerCase() ?? '';
  return profiles.filter((u) => {
    if (criteria.province && u.province !== criteria.province) return false;
    if (criteria.regency && u.regency !== criteria.regency) return false;
    if (criteria.district && u.district !== criteria.district) return false;
    if (criteria.field && !u.fields.includes(criteria.field)) return false;
    if (normalizedQuery.length > 0) {
      const haystack = `${u.fullName} ${u.pesantren} ${u.regency} ${u.province}`.toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

export function getUlamaBySlug(slug: string): UlamaProfile | undefined {
  return ULAMA_PROFILES.find((item) => item.slug === slug);
}

export interface SanadHub {
  id: string;
  title: string;
  stats: string;
  description: string;
  keyFigures: string;
  manuscripts: string;
}

export const SANAD_HUBS: readonly SanadHub[] = [
  {
    id: 'jombang',
    title: 'Simpul Jombang & Kediri (Jawa Timur)',
    stats: '248 Ulama · 1,420 Naskah',
    description:
      'Pusat transmisi sanad Shahih Bukhari, fikih Syafi’i, dan tradisi pesantren modern Nusantara.',
    keyFigures: 'KH. Hasyim Asy’ari, Syekh Ihsan Jampes, KH. Wahab Hasbullah, KH. Bisri Syansuri',
    manuscripts: 'Siraj ath-Thalibin, Adabul ‘Alim wal Muta’allim',
  },
  {
    id: 'banten',
    title: 'Simpul Serang & Banten',
    stats: '132 Ulama · 840 Naskah',
    description:
      'Penghubung utama jaringan ulama Banten–Haramain dan tradisi literasi fikih-tasawuf abad ke-19.',
    keyFigures: 'Syaikh Nawawi al-Bantani, Syaikh Arsyad Thawil, Syaikh Asnawi Caringin',
    manuscripts: 'Kasyifatus Saja, Tafsir Marah Labid',
  },
  {
    id: 'aceh',
    title: 'Simpul Aceh & Dayah Tanoh Abee',
    stats: '164 Ulama · 920 Naskah',
    description:
      'Lumbung manuskrip Melayu Jawi tertua di Nusantara sejak abad ke-16 dan ke-17.',
    keyFigures: 'Syekh Abdurrauf as-Singkili, Syekh Nuruddin ar-Raniri',
    manuscripts: 'Mir’at ath-Thullab, Tarjuman al-Mustafid',
  },
  {
    id: 'banjar',
    title: 'Simpul Martapura (Kalimantan Selatan)',
    stats: '98 Ulama · 410 Naskah',
    description:
      'Pusat penyebaran fikih Syafi’i berbahasa Melayu Jawi hingga semenanjung Melayu.',
    keyFigures: 'Syekh Muhammad Arsyad al-Banjari',
    manuscripts: 'Sabilal Muhtadin, Tuhfatur Raghibin',
  },
];
