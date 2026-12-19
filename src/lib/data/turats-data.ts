export type ManuscriptScript = 'pegon' | 'arab' | 'jawi';
export type ManuscriptStatus = 'digital' | 'verified' | 'restoration' | 'pending';

export interface ManuscriptLine {
  line: number;
  arab: string;
  latin: string;
  translation: string;
}

export interface ManuscriptRecord {
  slug: string;
  inventoryCode: string;
  title: string;
  arabicTitle: string;
  authorName: string;
  collectionOwner: string;
  script: ManuscriptScript;
  scriptLabel: string;
  material: string;
  dimensions: string;
  inkNotes: string;
  colophon: string;
  condition: string;
  status: ManuscriptStatus;
  statusLabel: string;
  totalPages: number;
  coverImage: string;
  summary: string;
  sanadChain: string;
  tahqiqNote: string;
  sampleLines: readonly ManuscriptLine[];
}

export const MANUSCRIPTS: readonly ManuscriptRecord[] = [
  {
    slug: 'siraj-ath-thalibin',
    inventoryCode: 'NT-MNS-0482',
    title: 'Siraj ath-Thalibin (Syarah Minhaj al-‘Abidin)',
    arabicTitle: 'سِرَاجُ الطَّالِبِيْنَ',
    authorName: 'Syekh Ihsan Jampes',
    collectionOwner: 'PP. Jampes, Kediri',
    script: 'pegon',
    scriptLabel: 'Pegon Jawa',
    material: 'Kertas Eropa (Watermark Pro Patria)',
    dimensions: '21.5 × 16.5 cm · 24 baris/hal',
    inkNotes: 'Hitam karbon, rubrikasi merah vermilion',
    colophon: 'Selesai disalin pada Jum’at Wage, 12 Syawal 1302 H',
    condition: 'Terawat',
    status: 'digital',
    statusLabel: 'Terverifikasi · Digital',
    totalPages: 340,
    coverImage: '/images/card-kitab.jpg',
    summary:
      'Syarah monumental atas Minhaj al-‘Abidin karya Imam al-Ghazali dalam tradisi tasawuf pesantren Jawa.',
    sanadChain: 'Syaikh Mahfudz at-Tarmasi → Syaikh Ahmad Khatib al-Minangkabawi',
    tahqiqNote:
      'Naskah banding PP. Jampes No. NT-0482 mencatat kata “نَوَّرَ” dengan syaddah, sedangkan naskah salinan Tremas mencatat “أَنَارَ”.',
    sampleLines: [
      {
        line: 1,
        arab: 'اَلْحَمْدُ لِلّٰهِ الَّذِيْ نَوَّرَ قُلُوْبَ الْعَارِفِيْنَ بِأَنْوَارِ الْهُدَى',
        latin: 'Alhamdulillahi al-ladzi nawwara quluba al-‘arifina bi anwari al-huda',
        translation: 'Segala puji bagi Allah yang menerangi hati para arifin dengan cahaya petunjuk.',
      },
      {
        line: 2,
        arab: 'وَعَرَّفَهُمْ طَرِيْقَ النَّجَاةِ فِي الدُّنْيَا وَالْآخِرَةِ',
        latin: 'Wa ‘arrafahum thariqa an-najati fi ad-dunya wa al-akhirah',
        translation: 'Dan memperkenalkan kepada mereka jalan keselamatan di dunia dan akhirat.',
      },
      {
        line: 3,
        arab: 'وَبَعْدُ فَهٰذَا شَرْحٌ لَطِيْفٌ عَلَى مِنْهَاجِ الْعَابِدِيْنَ',
        latin: 'Wa ba’du fahadza syarhun lathifun ‘ala Minhaj al-‘Abidin',
        translation: 'Adapun setelah itu, maka ini adalah syarah ringkas atas kitab Minhaj al-‘Abidin.',
      },
    ],
  },
  {
    slug: 'kasyifatus-saja',
    inventoryCode: 'NT-KIT-0112',
    title: 'Kasyifatus Saja fi Syarhi Safinatin Naja',
    arabicTitle: 'كَاشِفَةُ السَّجَا',
    authorName: 'Syaikh Nawawi al-Bantani',
    collectionOwner: 'PP. Tremas, Pacitan',
    script: 'pegon',
    scriptLabel: 'Pegon & Arab',
    material: 'Kertas Cetak Batu (Lithograph)',
    dimensions: '20 × 14 cm · 21 baris/hal',
    inkNotes: 'Tinta hitam cetak batu Makkah 1305 H',
    colophon: 'Dicetak di al-Matba’ah al-Miriyah, Makkah 1305 H',
    condition: 'Sangat Baik',
    status: 'digital',
    statusLabel: 'Terverifikasi · Digital',
    totalPages: 188,
    coverImage: '/images/hero-manuscript.jpg',
    summary:
      'Syarah fikih Syafi’iyah rujukan utama pesantren di Nusantara, dilengkapi catatan tepi berbahasa Pegon.',
    sanadChain: 'Syaikh Nawawi al-Bantani → KH. Hasyim Asy’ari',
    tahqiqNote:
      'Edisi cetak batu Makkah 1305 H memiliki tambahan catatan fiqih qashar shalat pada margin halaman 72.',
    sampleLines: [
      {
        line: 1,
        arab: 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ · أَمَّا بَعْدُ فَهٰذَا تَعْلِيْقٌ لَطِيْفٌ',
        latin: 'Bismillahi ar-rahmani ar-rahim · Amma ba’du fahadza ta’liqun lathif',
        translation: 'Dengan nama Allah Yang Maha Pengasih lagi Maha Penyayang. Ini adalah catatan ringkas.',
      },
    ],
  },
  {
    slug: 'manhaj-dzawin-nadzar',
    inventoryCode: 'NT-MNS-0094',
    title: 'Manhaj Dzawin Nadzar',
    arabicTitle: 'مَنْهَجُ ذَوِي النَّظَرِ',
    authorName: 'Syekh Mahfudz at-Tarmasi',
    collectionOwner: 'PP. Tremas, Pacitan',
    script: 'arab',
    scriptLabel: 'Arab',
    material: 'Kertas Eropa',
    dimensions: '22 × 16 cm · 25 baris/hal',
    inkNotes: 'Hitam karbon, judul rubrikasi merah',
    colophon: 'Diselesaikan di Makkah 1329 H / 1911 M',
    condition: 'Terawat',
    status: 'verified',
    statusLabel: 'Terverifikasi',
    totalPages: 256,
    coverImage: '/images/card-kitab.jpg',
    summary: 'Syarah Alfiyah as-Suyuthi dalam ilmu musthalah hadis karya Musnid al-Dunya.',
    sanadChain: 'Syaikh Abu Bakar Syatha → Syekh Mahfudz at-Tarmasi',
    tahqiqNote: 'Terverifikasi oleh tim filologi Tremas–Jombang.',
    sampleLines: [
      {
        line: 1,
        arab: 'مَنْهَجُ ذَوِي النَّظَرِ بِشَرْحِ مَنْظُوْمَةِ عِلْمِ الْأَثَرِ',
        latin: 'Manhaju Dzawi an-Nadzar bi Syarhi Mandzhumati ‘Ilmi al-Atsar',
        translation: 'Jalan para ahli telaah dalam menjelaskan bait-bait ilmu hadis.',
      },
    ],
  },
  {
    slug: 'sabilal-muhtadin',
    inventoryCode: 'NT-MNS-0145',
    title: 'Sabilal Muhtadin lit-Tafaqquhi fi Amrid-Din',
    arabicTitle: 'سَبِيْلُ الْمُهْتَدِيْنَ',
    authorName: 'Syekh Muhammad Arsyad al-Banjari',
    collectionOwner: 'Martapura, Kalsel',
    script: 'jawi',
    scriptLabel: 'Melayu Jawi',
    material: 'Kertas Dluwang',
    dimensions: '23 × 17 cm · 22 baris/hal',
    inkNotes: 'Hitam besi-gall, aksara Jawi rapi',
    colophon: '1195 H / 1781 M · Banjar',
    condition: 'Rentan / Rapuh',
    status: 'restoration',
    statusLabel: 'Dalam Restorasi',
    totalPages: 312,
    coverImage: '/images/card-kitab.jpg',
    summary: 'Karya fikih Melayu Jawi terbesar di Nusantara abad ke-18.',
    sanadChain: 'Syekh Muhammad Arsyad al-Banjari → Ulama Banjar & Semenanjung Melayu',
    tahqiqNote: 'Halaman 1–40 sedang dalam proses deasidifikasi di laboratorium konservasi.',
    sampleLines: [
      {
        line: 1,
        arab: 'سَبِيْلُ الْمُهْتَدِيْنَ لِلتَّفَقُّهِ فِي أَمْرِ الدِّيْنِ',
        latin: 'Sabil al-Muhtadin li at-Tafaqquh fi Amri ad-Din',
        translation: 'Jalan orang-orang yang mendapat petunjuk dalam mendalami agama.',
      },
    ],
  },
];

export function filterManuscripts(
  items: readonly ManuscriptRecord[],
  criteria: { script?: string; status?: string; query?: string },
): ManuscriptRecord[] {
  const q = criteria.query?.trim().toLowerCase() ?? '';
  return items.filter((m) => {
    if (criteria.script && m.script !== criteria.script) return false;
    if (criteria.status && m.status !== criteria.status) return false;
    if (q.length > 0) {
      const hay = `${m.title} ${m.inventoryCode} ${m.authorName} ${m.collectionOwner}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function getManuscriptBySlug(slug: string): ManuscriptRecord | undefined {
  return MANUSCRIPTS.find((m) => m.slug === slug);
}

export type TuratsEventType = 'webinar' | 'workshop' | 'festival';

export interface TuratsEvent {
  slug: string;
  title: string;
  type: TuratsEventType;
  dateLabel: string;
  startDateIso: string;
  location: string;
  quotaNote: string;
  description: string;
}

export const TURATS_EVENTS: readonly TuratsEvent[] = [
  {
    slug: 'workshop-aksara-pegon-2026',
    title: 'Workshop Pembacaan & Transkripsi Aksara Pegon',
    type: 'workshop',
    dateLabel: '24–26 Des 2026 · Offline',
    startDateIso: '2026-12-24',
    location: 'Turats Center Jombang',
    quotaNote: 'Kuota tersisa 14 peserta · E-sertifikat',
    description: 'Pelatihan intensif membaca aksara Pegon Jawa dan metodologi transkripsi ilmiah.',
  },
  {
    slug: 'ngaji-manuskrip-siraj-thalibin',
    title: 'Ngaji Manuskrip: Siraj ath-Thalibin & Etika Sufi',
    type: 'webinar',
    dateLabel: '29 Des 2026 · Zoom',
    startDateIso: '2026-12-29',
    location: 'Daring (Zoom & YouTube Live)',
    quotaNote: 'Narasumber: Dr. KH. Abdul Ghofur Maimoen · Gratis',
    description: 'Kajian langsung manuskrip Siraj ath-Thalibin karya Syekh Ihsan Jampes.',
  },
  {
    slug: 'festival-manuskrip-cirebon-4',
    title: 'Festival Manuskrip Nusantara ke-4',
    type: 'festival',
    dateLabel: '15–18 Jan 2027 · Cirebon',
    startDateIso: '2027-01-15',
    location: 'Keraton & Gedung Kebudayaan Cirebon',
    quotaNote: 'Pameran naskah kuno, bazar kitab, & temu filolog',
    description: 'Perhelatan tahunan pelestarian manuskrip Nusantara bersama 18 pesantren mitra.',
  },
];

export interface TeamMemberItem {
  name: string;
  roleTitle: string;
  division: 'penasihat' | 'pengurus';
  portrait: string;
}

export const TEAM_MEMBERS: readonly TeamMemberItem[] = [
  {
    name: 'KH. M. Zulfa Mustofa',
    roleTitle: 'Ketua Dewan Penasihat · Pakar Sanad',
    division: 'penasihat',
    portrait: '/images/portrait-ulama-1.jpg',
  },
  {
    name: 'Dr. KH. Abdul Ghofur Maimoen',
    roleTitle: 'Pakar Turats & Tafsir',
    division: 'penasihat',
    portrait: '/images/portrait-ulama-2.jpg',
  },
  {
    name: 'Prof. Dr. Oman Fathurahman',
    roleTitle: 'Guru Besar Filologi & Penasihat Manuskrip',
    division: 'penasihat',
    portrait: '/images/portrait-ulama-3.jpg',
  },
  {
    name: 'Kiai Ahmad Ginanjar',
    roleTitle: 'Direktur Eksekutif / Filolog',
    division: 'pengurus',
    portrait: '/images/portrait-ulama-2.jpg',
  },
  {
    name: 'Ust. Muhammad Hamdan',
    roleTitle: 'Koordinator Inventarisasi',
    division: 'pengurus',
    portrait: '/images/portrait-ulama-1.jpg',
  },
  {
    name: 'Dr. Hj. Hindun Anisah',
    roleTitle: 'Koordinator Riset & Kajian',
    division: 'pengurus',
    portrait: '/images/portrait-ulama-3.jpg',
  },
  {
    name: 'Ust. Syarifuddin, M.Hum',
    roleTitle: 'Kepala Perpustakaan Digital',
    division: 'pengurus',
    portrait: '/images/portrait-ulama-2.jpg',
  },
];
