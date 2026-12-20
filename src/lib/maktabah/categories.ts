export type CoverTheme = 'emerald' | 'maroon' | 'navy' | 'leather' | 'gold';

export interface MaktabahCategorySeed {
  id: string;
  shamelaCategoryId: number;
  nameAr: string;
  nameId: string;
  slug: string;
  coverTheme: CoverTheme;
  sortOrder: number;
}

export const MAKTABAH_CATEGORIES: readonly MaktabahCategorySeed[] = [
  { id: 'mcat-1', shamelaCategoryId: 1, nameAr: 'العقيدة', nameId: 'Akidah & Tauhid', slug: 'akidah', coverTheme: 'navy', sortOrder: 1 },
  { id: 'mcat-2', shamelaCategoryId: 2, nameAr: 'الفرق والردود', nameId: 'Firqah & Rudud', slug: 'firqah', coverTheme: 'navy', sortOrder: 2 },
  { id: 'mcat-3', shamelaCategoryId: 3, nameAr: 'التفسير', nameId: 'Tafsir al-Qur’an', slug: 'tafsir', coverTheme: 'emerald', sortOrder: 3 },
  { id: 'mcat-4', shamelaCategoryId: 4, nameAr: 'علوم القرآن وأصول التفسير', nameId: 'Ulumul Qur’an', slug: 'ulumul-quran', coverTheme: 'emerald', sortOrder: 4 },
  { id: 'mcat-5', shamelaCategoryId: 5, nameAr: 'التجويد والقراءات', nameId: 'Tajwid & Qira’at', slug: 'tajwid-qiraat', coverTheme: 'emerald', sortOrder: 5 },
  { id: 'mcat-6', shamelaCategoryId: 6, nameAr: 'كتب السنة', nameId: 'Kutubus Sunnah', slug: 'hadis', coverTheme: 'maroon', sortOrder: 6 },
  { id: 'mcat-7', shamelaCategoryId: 7, nameAr: 'شروح الحديث', nameId: 'Syarah Hadis', slug: 'syarah-hadis', coverTheme: 'maroon', sortOrder: 7 },
  { id: 'mcat-8', shamelaCategoryId: 8, nameAr: 'التخريج والأطراف', nameId: 'Takhrij & Athraf', slug: 'takhrij', coverTheme: 'maroon', sortOrder: 8 },
  { id: 'mcat-9', shamelaCategoryId: 9, nameAr: 'العلل والسؤلات الحديثية', nameId: 'Ilal Hadis', slug: 'ilal-hadis', coverTheme: 'maroon', sortOrder: 9 },
  { id: 'mcat-10', shamelaCategoryId: 10, nameAr: 'علوم الحديث', nameId: 'Ulumul Hadis', slug: 'ulumul-hadis', coverTheme: 'maroon', sortOrder: 10 },
  { id: 'mcat-11', shamelaCategoryId: 11, nameAr: 'أصول الفقه', nameId: 'Ushul Fikih', slug: 'ushul-fikih', coverTheme: 'leather', sortOrder: 11 },
  { id: 'mcat-12', shamelaCategoryId: 12, nameAr: 'علوم الفقه والقواعد الفقهية', nameId: 'Qawa’id Fikihiyyah', slug: 'qawaid-fikih', coverTheme: 'leather', sortOrder: 12 },
  { id: 'mcat-13', shamelaCategoryId: 13, nameAr: 'المنطق', nameId: 'Ilmu Mantiq', slug: 'mantiq', coverTheme: 'navy', sortOrder: 13 },
  { id: 'mcat-14', shamelaCategoryId: 14, nameAr: 'الفقه الحنفي', nameId: 'Fikih Hanafi', slug: 'fikih-hanafi', coverTheme: 'leather', sortOrder: 14 },
  { id: 'mcat-15', shamelaCategoryId: 15, nameAr: 'الفقه المالكي', nameId: 'Fikih Maliki', slug: 'fikih-maliki', coverTheme: 'leather', sortOrder: 15 },
  { id: 'mcat-16', shamelaCategoryId: 16, nameAr: 'الفقه الشافعي', nameId: 'Fikih Syafi’i', slug: 'fikih-syafii', coverTheme: 'emerald', sortOrder: 16 },
  { id: 'mcat-17', shamelaCategoryId: 17, nameAr: 'الفقه الحنبلي', nameId: 'Fikih Hanbali', slug: 'fikih-hanbali', coverTheme: 'leather', sortOrder: 17 },
  { id: 'mcat-18', shamelaCategoryId: 18, nameAr: 'الفقه العام', nameId: 'Fikih Umum', slug: 'fikih-umum', coverTheme: 'leather', sortOrder: 18 },
  { id: 'mcat-19', shamelaCategoryId: 19, nameAr: 'مسائل فقهية', nameId: 'Masa’il Fikihiyyah', slug: 'masail-fikih', coverTheme: 'leather', sortOrder: 19 },
  { id: 'mcat-20', shamelaCategoryId: 20, nameAr: 'السياسة الشرعية والقضاء', nameId: 'Siyasah & Qadha', slug: 'siyasah-qadha', coverTheme: 'navy', sortOrder: 20 },
  { id: 'mcat-21', shamelaCategoryId: 21, nameAr: 'الفرائض والوصايا', nameId: 'Faraidh & Wasiat', slug: 'faraidh', coverTheme: 'leather', sortOrder: 21 },
  { id: 'mcat-22', shamelaCategoryId: 22, nameAr: 'الفتاوى', nameId: 'Fatwa Ulama', slug: 'fatwa', coverTheme: 'leather', sortOrder: 22 },
  { id: 'mcat-23', shamelaCategoryId: 23, nameAr: 'الرقائق والآداب والأذكار', nameId: 'Tasawuf, Adab & Dzikir', slug: 'tasawuf-adab', coverTheme: 'gold', sortOrder: 23 },
  { id: 'mcat-24', shamelaCategoryId: 24, nameAr: 'السيرة النبوية', nameId: 'Sirah Nabawiyah', slug: 'sirah', coverTheme: 'gold', sortOrder: 24 },
  { id: 'mcat-25', shamelaCategoryId: 25, nameAr: 'التاريخ', nameId: 'Tarikh & Sejarah', slug: 'tarikh', coverTheme: 'maroon', sortOrder: 25 },
  { id: 'mcat-26', shamelaCategoryId: 26, nameAr: 'التراجم والطبقات', nameId: 'Tarajim & Thabaqat', slug: 'tarajim', coverTheme: 'maroon', sortOrder: 26 },
  { id: 'mcat-27', shamelaCategoryId: 27, nameAr: 'الأنساب', nameId: 'Nasab & Silsilah', slug: 'nasab', coverTheme: 'gold', sortOrder: 27 },
  { id: 'mcat-28', shamelaCategoryId: 28, nameAr: 'البلدان والرحلات', nameId: 'Rihlah & Geografi', slug: 'rihlah', coverTheme: 'navy', sortOrder: 28 },
  { id: 'mcat-29', shamelaCategoryId: 29, nameAr: 'كتب اللغة', nameId: 'Ilmu Bahasa Arab', slug: 'bahasa-arab', coverTheme: 'emerald', sortOrder: 29 },
  { id: 'mcat-30', shamelaCategoryId: 30, nameAr: 'الغريب والمعاجم', nameId: 'Kamus & Mu’jam', slug: 'kamus-mujam', coverTheme: 'emerald', sortOrder: 30 },
  { id: 'mcat-31', shamelaCategoryId: 31, nameAr: 'النحو والصرف', nameId: 'Nahwu & Sharaf', slug: 'nahwu-sharaf', coverTheme: 'emerald', sortOrder: 31 },
  { id: 'mcat-32', shamelaCategoryId: 32, nameAr: 'الأدب', nameId: 'Adab & Sastra', slug: 'adab', coverTheme: 'gold', sortOrder: 32 },
  { id: 'mcat-33', shamelaCategoryId: 33, nameAr: 'العروض والقوافي', nameId: 'Arudh & Qawafi', slug: 'arudh', coverTheme: 'gold', sortOrder: 33 },
  { id: 'mcat-34', shamelaCategoryId: 34, nameAr: 'الشعر ودواوينه', nameId: 'Syair & Diwan', slug: 'syair', coverTheme: 'gold', sortOrder: 34 },
  { id: 'mcat-35', shamelaCategoryId: 35, nameAr: 'البلاغة', nameId: 'Balaghah', slug: 'balaghah', coverTheme: 'gold', sortOrder: 35 },
  { id: 'mcat-36', shamelaCategoryId: 36, nameAr: 'الجوامع', nameId: 'Jawami’ & Ensiklopedi', slug: 'jawami', coverTheme: 'navy', sortOrder: 36 },
  { id: 'mcat-37', shamelaCategoryId: 37, nameAr: 'فهارس الكتب والأدلة', nameId: 'Fihris & Katalog', slug: 'fihris', coverTheme: 'navy', sortOrder: 37 },
  { id: 'mcat-38', shamelaCategoryId: 38, nameAr: 'الطب', nameId: 'Thibbun Nabawi', slug: 'thib', coverTheme: 'emerald', sortOrder: 38 },
  { id: 'mcat-39', shamelaCategoryId: 39, nameAr: 'كتب عامة', nameId: 'Khazanah Umum', slug: 'umum', coverTheme: 'leather', sortOrder: 39 },
  { id: 'mcat-40', shamelaCategoryId: 40, nameAr: 'علوم أخرى', nameId: 'Disiplin Lainnya', slug: 'lainnya', coverTheme: 'navy', sortOrder: 40 },
  { id: 'mcat-41', shamelaCategoryId: 41, nameAr: 'التراث الإندونيسي', nameId: 'Kitab Nusantara', slug: 'kitab-nusantara', coverTheme: 'emerald', sortOrder: 0 },
];

export interface MaktabahRumpun {
  id: string;
  label: string;
  labelAr: string;
  categoryIds: readonly number[];
}

export const MAKTABAH_RUMPUN: readonly MaktabahRumpun[] = [
  {
    id: 'nusantara',
    label: 'Kitab Nusantara',
    labelAr: 'التراث الإندونيسي',
    categoryIds: [41],
  },
  {
    id: 'quran',
    label: 'Al-Qur’an & Tafsir',
    labelAr: 'القرآن والتفسير',
    categoryIds: [3, 4, 5],
  },
  {
    id: 'hadis',
    label: 'Hadis & Syarahnya',
    labelAr: 'الحديث وعلومه',
    categoryIds: [6, 7, 8, 9, 10],
  },
  {
    id: 'fikih',
    label: 'Fikih & Ushul Fikih',
    labelAr: 'الفقه وأصوله',
    categoryIds: [11, 12, 14, 15, 16, 17, 18, 19, 20, 21, 22],
  },
  {
    id: 'akidah',
    label: 'Akidah, Mantiq & Tasawuf',
    labelAr: 'العقيدة والرقائق',
    categoryIds: [1, 2, 13, 23],
  },
  {
    id: 'tarikh',
    label: 'Sirah, Tarikh & Tarajim',
    labelAr: 'السيرة والتاريخ',
    categoryIds: [24, 25, 26, 27, 28],
  },
  {
    id: 'lughah',
    label: 'Bahasa, Nahwu & Balaghah',
    labelAr: 'اللغة والنحو والأدب',
    categoryIds: [29, 30, 31, 32, 33, 34, 35],
  },
  {
    id: 'umum',
    label: 'Ensiklopedi, Fihris & Umum',
    labelAr: 'الجوامع والعلوم',
    categoryIds: [36, 37, 38, 39, 40],
  },
];

export interface SampleBookPage {
  volumeNumber: number;
  pageNumber: number;
  matanAr: string | null;
  syarahAr: string;
  bodyDiacritizedAr: string;
  footnotesAr: string | null;
  cachedTranslationModern: string | null;
  cachedTranslationPesantren: string | null;
}

export interface SampleMaktabahBook {
  id: string;
  slug: string;
  shamelaBookId: number | null;
  categoryId: string;
  categoryNameId: string;
  coverTheme: CoverTheme;
  titleAr: string;
  titleLatin: string;
  authorNameAr: string;
  authorNameLatin: string;
  editionInfo: string;
  totalPages: number;
  totalVolumes: number;
  syncStatus: 'partial' | 'complete';
  toc: { titleAr: string; level?: number; volumeNumber: number; pageNumber: number }[];
  pages: SampleBookPage[];
}

export const SAMPLE_MAKTABAH_BOOKS: readonly SampleMaktabahBook[] = [
  {
    id: 'book-kasyifatus-saja',
    slug: 'kasyifatus-saja',
    shamelaBookId: 12001,
    categoryId: 'mcat-16',
    categoryNameId: 'Fikih Syafi’i',
    coverTheme: 'emerald',
    titleAr: 'كاشفة السجا في شرح سفينة النجا',
    titleLatin: 'Kasyifatus Saja fi Syarhi Safinatin Naja',
    authorNameAr: 'محمد بن عمر نووي الجاوي البنتني',
    authorNameLatin: 'Syaikh Nawawi al-Bantani',
    editionInfo: 'Edisi Tahqiq Pesantren · Cet. Nusantara',
    totalPages: 6,
    totalVolumes: 1,
    syncStatus: 'complete',
    toc: [
      { titleAr: 'مقدمة المؤلف والبسملة', level: 1, volumeNumber: 1, pageNumber: 1 },
      { titleAr: 'كتاب العقيدة وأصول الدين', level: 1, volumeNumber: 1, pageNumber: 2 },
      { titleAr: 'فصل: أركان الإسلام', level: 2, volumeNumber: 1, pageNumber: 2 },
      { titleAr: 'فصل: أركان الإيمان', level: 2, volumeNumber: 1, pageNumber: 3 },
      { titleAr: 'فصل: معنى لا إله إلا الله', level: 2, volumeNumber: 1, pageNumber: 4 },
      { titleAr: 'كتاب الطهارة وأحكام التكليف', level: 1, volumeNumber: 1, pageNumber: 5 },
      { titleAr: 'فصل: علامات البلوغ', level: 2, volumeNumber: 1, pageNumber: 5 },
      { titleAr: 'فصل: شروط إجزاء الحجر', level: 2, volumeNumber: 1, pageNumber: 6 },
    ],
    pages: [
      {
        volumeNumber: 1,
        pageNumber: 1,
        matanAr:
          'بِسْمِ اللهِ الرَّحْمٰنِ الرَّحِيْمِ . اَلْحَمْدُ لِلّٰهِ رَبِّ الْعَالَمِيْنَ وَبِهِ نَسْتَعِيْنُ عَلَى أُمُوْرِ الدُّنْيَا وَالدِّيْنِ . وَصَلَّى اللّٰهُ وَسَلَّمَ عَلَى سَيِّدِنَا مُحَمَّدٍ خَاتَمِ النَّبِيِّيْنَ .',
        syarahAr:
          'ابتدأ المصنف رحمه الله كتابه بالبسملة اقتداءً بالكتاب العزيز، وعملاً بخبر: «كل أمر ذي بال لا يبدأ فيه ببسم الله الرحمن الرحيم فهو أبتر» (١). ثم ثنّى بالحمدلة التي هي الثناء على الله تعالى بالجميل الاختياري على جهة التعظيم والتبجيل، سواء تعلق بفضيلة أم بفواضل.\n\nوإنما قال: «وبه نستعين» بتقديم المعمول لإفادة الحصر والاختصاص، أي نطلب العون من الله وحده لا من غيره على أمور الدنيا من المعيشة والتكسب، وأمور الدين من العبادات والطاعات الموصلة إلى رضوانه سبحانه وتعالى.',
        bodyDiacritizedAr:
          'اِبْتَدَأَ الْمُصَنِّفُ رَحِمَهُ اللّٰهُ كِتَابَهُ بِالْبَسْمَلَةِ اِقْتِدَاءً بِالْكِتَابِ الْعَزِيْزِ، وَعَمَلًا بِخَبَرِ: «كُلُّ أَمْرٍ ذِي بَالٍ لَا يُبْدَأُ فِيْهِ بِبِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ فَهُوَ أَبْتَرُ» (١). ثُمَّ ثَنَّى بِالْحَمْدَلَةِ الَّتِي هِيَ الثَّنَاءُ عَلَى اللّٰهِ تَعَالَى بِالْجَمِيْلِ الْاِخْتِيَارِيِّ عَلَى جِهَةِ التَّعْظِيْمِ وَالتَّبْجِيْلِ، سَوَاءٌ تَعَلَّقَ بِفَضِيْلَةٍ أَمْ بِفَوَاضِلَ.\n\nوَإِنَّمَا قَالَ: «وَبِهِ نَسْتَعِيْنُ» بِتَقْدِيْمِ الْمَعْمُوْلِ لِإِفَادَةِ الْحَصْرِ وَالْاِخْتِصَاصِ، أَيْ نَطْلُبُ الْعَوْنَ مِنَ اللّٰهِ وَحْدَهُ لَا مِنْ غَيْرِهِ عَلَى أُمُوْرِ الدُّنْيَا مِنَ الْمَعِيْشَةِ وَالتَّكَسُّبِ، وَأُمُوْرِ الدِّيْنِ مِنَ الْعِبَادَاتِ وَالطَّاعَاتِ الْمُوْصِلَةِ إِلَى رِضْوَانِهِ سُبْحَانَهُ وَتَعَالَى.',
        footnotesAr:
          '(١) قوله: «ذي بال» أي حال يُهتم به شرعاً بحيث لا يكون محرماً ولا مكروهاً ولا محقراً. والحديث أخرجه الخطيب البغدادي في «الجامع» وحسّنه جمع من الحفاظ، ومنهم الإمام النووي رحمه الله.\n(٢) التبجيل: التعظيم والتكريم، وهو من ألطف ما جرى عليه أسلوب المصنفين في المقدمات.',
        cachedTranslationModern:
          'Pengarang mengawali kitabnya dengan basmalah sebagai bentuk meneladani Al-Qur’an al-Aziz sekaligus mengamalkan hadis bahwa setiap perkara penting yang tidak dimulai dengan basmalah akan terputus keberkahannya. Kemudian beliau menyambungnya dengan hamdalah, yakni pujian kepada Allah dengan sifat keindahan dalam rangka pengagungan dan pemuliaan.',
        cachedTranslationPesantren:
          'Ngawiti sopo Mualif ing kitabe kelawan basmalah kerono manut Al-Qur’an lan ngamalake hadis: saben-saben perkara kang nduweni nilai syar’i kang ora diwiwiti kelawan bismillah mongko bakal pegot (kurang berkahe). Nuli nyambung kelawan hamdalah.',
      },
      {
        volumeNumber: 1,
        pageNumber: 2,
        matanAr:
          'فَصْلٌ : أَرْكَانُ الْإِسْلَامِ خَمْسَةٌ : شَهَادَةُ أَنْ لَا إِلٰهَ إِلَّا اللّٰهُ وَأَنَّ مُحَمَّدًا رَسُوْلُ اللّٰهِ ، وَإِقَامُ الصَّلَاةِ ، وَإِيْتَاءُ الزَّكَاةِ ، وَصَوْمُ رَمَضَانَ ، وَحَجُّ الْبَيْتِ مَنِ اسْتَطَاعَ إِلَيْهِ سَبِيْلًا (١) .',
        syarahAr:
          'أي أجزاء ماهية الإسلام التي يقوم بها بنيانه خمسة: الأول الشهادتان، وقد جعلهما المصنف ركناً واحداً لشدة الارتباط بينهما، ولأن الشهادة بالرسالة لا تنفع بدون الشهادة بالوحدانية.\n\nوالثاني إقامة الصلاة، بمعنى أداؤها بشروطها وأركانها في أوقاتها المحددة شرعاً على الوجه الأكمل. والثالث إيتاء الزكاة أي إعطاؤها لمستحقيها الثمانية الذين نص عليهم القرآن الكريم (٢). والرابع صوم رمضان وهو الإمساك عن المفطرات بنية من طلوع الفجر الصادق إلى غروب الشمس. والخامس حج البيت الحرام لمن استطاع إليه سبيلاً.',
        bodyDiacritizedAr:
          'أَيْ أَجْزَاءُ مَاهِيَّةِ الْإِسْلَامِ الَّتِي يَقُوْمُ بِهَا بُنْيَانُهُ خَمْسَةٌ: الْأَوَّلُ الشَّهَادَتَانِ، وَقَدْ جَعَلَهُمَا الْمُصَنِّفُ رُكْنًا وَاحِدًا لِشِدَّةِ الْاِرْتِبَاطِ بَيْنَهُمَا، وَلِأَنَّ الشَّهَادَةَ بِالرِّسَالَةِ لَا تَنْفَعُ بِدُوْنِ الشَّهَادَةِ بِالْوَحْدَانِيَّةِ.\n\nوَالثَّانِي إِقَامُ الصَّلَاةِ، بِمَعْنَى أَدَاؤُهَا بِشُرُوْطِهَا وَأَرْكَانِهَا فِي أَوْقَاتِهَا الْمُحَدَّدَةِ شَرْعًا عَلَى الْوَجْهِ الْأَكْمَلِ. وَالثَّالِثُ إِيْتَاءُ الزَّكَاةِ أَيْ إِعْطَاؤُهَا لِمُسْتَحِقِّيْهَا الثَّمَانِيَةِ الَّذِيْنَ نَصَّ عَلَيْهِمُ الْقُرْآنُ الْكَرِيْمُ (٢). وَالرَّابِعُ صَوْمُ رَمَضَانَ وَهُوَ الْإِمْسَاكُ عَنِ الْمُفَطِّرَاتِ بِنِيَّةٍ مِنْ طُلُوْعِ الْفَجْرِ الصَّادِقِ إِلَى غُرُوْبِ الشَّمْسِ. وَالْخَامِسُ حَجُّ الْبَيْتِ الْحَرَامِ لِمَنِ اسْتَطَاعَ إِلَيْهِ سَبِيْلًا.',
        footnotesAr:
          '(١) الاستطاعة تشمل الزاد والراحلة وأمن الطريق عند جمهور الشافعية، كما فصّل ذلك الإمام الباجوري في حاشيته.\n(٢) المصارف الثمانية مذكورة في سورة التوبة الآية ٦٠.',
        cachedTranslationModern:
          'Artinya, unsur pokok yang menopang bangunan Islam berjumlah lima. Pertama, dua kalimat syahadat yang oleh pengarang dijadikan satu rukun karena eratnya keterkaitan di antara keduanya; kemudian menegakkan salat, yaitu menunaikannya lengkap dengan syarat dan rukunnya pada waktunya.',
        cachedTranslationPesantren: null,
      },
      {
        volumeNumber: 1,
        pageNumber: 3,
        matanAr:
          'فَصْلٌ : أَرْكَانُ الْإِيْمَانِ سِتَّةٌ : أَنْ تُؤْمِنَ بِاللّٰهِ ، وَمَلَائِكَتِهِ ، وَكُتُبِهِ ، وَرُسُلِهِ ، وَالْيَوْمِ الْآخِرِ ، وَبِالْقَدَرِ خَيْرِهِ وَشَرِّهِ مِنَ اللّٰهِ تَعَالَى .',
        syarahAr:
          'الإيمان لغةً مطلق التصديق، وشرعاً تصديق القلب بجميع ما جاء به النبي صلى الله عليه وسلم مما علم من الدين بالضرورة، وتجري هذه الأركان الستة على نهج حديث جبريل المشهور (١).\n\nفالمراد بالإيمان بالله اعتقاد وجوده واتصافه بصفات الكمال وتنزهه عن صفات النقص. والملائكة أجسام لطيفة نورانية لا يعصون الله ما أمرهم ويفعلون ما يؤمرون. والكتب السماوية المنزلة لهداية الخلق. والرسل هم البشر الموحى إليهم بشرع مأمورون بتبليغه للناس.',
        bodyDiacritizedAr:
          'الْإِيْمَانُ لُغَةً مُطْلَقُ التَّصْدِيْقِ، وَشَرْعًا تَصْدِيْقُ الْقَلْبِ بِجَمِيْعِ مَا جَاءَ بِهِ النَّبِيُّ صَلَّى اللّٰهُ عَلَيْهِ وَسَلَّمَ مِمَّا عُلِمَ مِنَ الدِّيْنِ بِالضَّرُوْرَةِ، وَتَجْرِي هٰذِهِ الْأَرْكَانُ السِّتَّةُ عَلَى نَهْجِ حَدِيْثِ جِبْرِيْلَ الْمَشْهُوْرِ (١).\n\nفَالْمُرَادُ بِالْإِيْمَانِ بِاللّٰهِ اِعْتِقَادُ وُجُوْدِهِ وَاتِّصَافُهُ بِصِفَاتِ الْكَمَالِ وَتَنَزُّهُهُ عَنْ صِفَاتِ النَّقْصِ. وَالْمَلَائِكَةُ أَجْسَامٌ لَطِيْفَةٌ نُوْرَانِيَّةٌ لَا يَعْصُوْنَ اللّٰهَ مَا أَمَرَهُمْ وَيَفْعَلُوْنَ مَا يُؤْمَرُوْنَ. وَالْكُتُبُ السَّمَاوِيَّةُ الْمُنَزَّلَةُ لِهِدَايَةِ الْخَلْقِ. وَالرُّسُلُ هُمُ الْبَشَرُ الْمُوْحَى إِلَيْهِمْ بِشَرْعٍ مَأْمُوْرُوْنَ بِتَبْلِيْغِهِ لِلنَّاسِ.',
        footnotesAr:
          '(١) أخرج حديث جبريل الإمام مسلم في أول كتاب الإيمان من صحيحه من رواية عمر بن الخطاب رضي الله عنه.',
        cachedTranslationModern:
          'Iman secara bahasa berarti pembenaran mutlak, sedangkan menurut syariat adalah pembenaran hati atas segala ajaran yang dibawa Nabi ﷺ yang diketahui secara pasti sebagai bagian dari agama. Keenam rukun ini selaras dengan hadis Jibril yang masyhur.',
        cachedTranslationPesantren: null,
      },
      {
        volumeNumber: 1,
        pageNumber: 4,
        matanAr:
          'فَصْلٌ : وَمَعْنَى لَا إِلٰهَ إِلَّا اللّٰهُ : لَا مَعْبُوْدَ بِحَقٍّ فِي الْوُجُوْدِ إِلَّا اللّٰهُ .',
        syarahAr:
          'لما فرغ المصنف من بيان أركان الإيمان شرع في تفسير كلمة التوحيد التي هي أعظم الأركان وأصلها الأصيل. فتقدير الخبر: «بحق» احترازاً عن المعبودات الباطلة التي عبدها المشركون من دون الله تعالى (١).\n\nوهذه الكلمة الشريفة تنطوي على النفي والإثبات؛ فنفي الألوهية عن كل ما سوى الله تعالى، وإثباتها لله وحده لا شريك له في ذاته ولا في صفاته ولا في أفعاله.',
        bodyDiacritizedAr:
          'لَمَّا فَرَغَ الْمُصَنِّفُ مِنْ بَيَانِ أَرْكَانِ الْإِيْمَانِ شَرَعَ فِي تَفْسِيْرِ كَلِمَةِ التَّوْحِيْدِ الَّتِي هِيَ أَعْظَمُ الْأَرْكَانِ وَأَصْلُهَا الْأَصِيْلُ. فَتَقْدِيْرُ الْخَبَرِ: «بِحَقٍّ» اِحْتِرَازًا عَنِ الْمَعْبُوْدَاتِ الْبَاطِلَةِ الَّتِي عَبَدَهَا الْمُشْرِكُوْنَ مِنْ دُوْنِ اللّٰهِ تَعَالَى (١).\n\nوَهٰذِهِ الْكَلِمَةُ الشَّرِيْفَةُ تَنْطَوِي عَلَى النَّفْيِ وَالْإِثْبَاتِ؛ فَنَفْيُ الْأُلُوْهِيَّةِ عَنْ كُلِّ مَا سِوَى اللّٰهِ تَعَالَى، وَإِثْبَاتُهَا لِلّٰهِ وَحْدَهُ لَا شَرِيْكَ لَهُ فِي ذَاتِهِ وَلَا فِي صِفَاتِهِ وَلَا فِي أَفْعَالِهِ.',
        footnotesAr:
          '(١) قال السعد التفتازاني: المعبود بحق هو المستحق للعبادة لذاته، وهو الله تعالى وحده.',
        cachedTranslationModern:
          'Setelah menjelaskan rukun iman, pengarang memaparkan makna kalimat tauhid sebagai pokok segala rukun. Kata “dengan hak” berfungsi mengecualikan sesembahan batil yang disembah selain Allah. Kalimat mulia ini menghimpun penafian dan penetapan.',
        cachedTranslationPesantren: null,
      },
      {
        volumeNumber: 1,
        pageNumber: 5,
        matanAr:
          'فَصْلٌ : عَلَامَاتُ الْبُلُوْغِ ثَلَاثٌ : تَمَامُ خَمْسَ عَشْرَةَ سَنَةً فِي الذَّكَرِ وَالْأُنْثَى ، وَالْاِحْتِلَامُ فِي الذَّكَرِ وَالْأُنْثَى لِتِسْعِ سِنِيْنَ ، وَالْحَيْضُ فِي الْأُنْثَى لِتِسْعِ سِنِيْنَ .',
        syarahAr:
          'البلوغ في اللغة الوصول، وفي الاصطلاح انتهاء الصغر وابتداء التكليف الشرعي. وهذه العلامات الثلاث إنما هي تحديدية من جهة الشرع لحصول الاستعداد العقلي والبدني لتحمل الأمانة (١).\n\nوالمعتبر في الحساب هو السنين القمرية التحديدية، أي باستكمال خمس عشرة سنة هجرية من وقت انفصال المولود عن بطن أمه. وأما الاحتلام والحيض فهما أمارتان حسيتان تدلان على كمال القوة البشرية عند بلوغ تسع سنين قمرية تقريباً.',
        bodyDiacritizedAr:
          'الْبُلُوْغُ فِي اللُّغَةِ الْوُصُوْلُ، وَفِي الْاِصْطِلَاحِ اِنْتِهَاءُ الصِّغَرِ وَابْتِدَاءُ التَّكْلِيْفِ الشَّرْعِيِّ. وَهٰذِهِ الْعَلَامَاتُ الثَّلَاثُ إِنَّمَا هِيَ تَحْدِيْدِيَّةٌ مِنْ جِهَةِ الشَّرْعِ لِحُصُوْلِ الْاِسْتِعْدَادِ الْعَقْلِيِّ وَالْبَدَنِيِّ لِتَحَمُّلِ الْأَمَانَةِ (١).\n\nوَالْمُعْتَبَرُ فِي الْحِسَابِ هُوَ السِّنِيْنُ الْقَمَرِيَّةُ التَّحْدِيْدِيَّةُ، أَيْ بِاسْتِكْمَالِ خَمْسَ عَشْرَةَ سَنَةً هِجْرِيَّةً مِنْ وَقْتِ اِنْفِصَالِ الْمَوْلُوْدِ عَنْ بَطْنِ أُمِّهِ. وَأَمَّا الْاِحْتِلَامُ وَالْحَيْضُ فَهُمَا أَمَارَتَانِ حِسِّيَّتَانِ تَدُلَّانِ عَلَى كَمَالِ الْقُوَّةِ الْبَشَرِيَّةِ عِنْدَ بُلُوْغِ تِسْعِ سِنِيْنَ قَمَرِيَّةً تَقْرِيْبًا.',
        footnotesAr:
          '(١) انظر تفصيل المسألة في «فتح القريب المجيب» و«منهاج الطالبين» للإمام النووي، باب الحجر.',
        cachedTranslationModern: null,
        cachedTranslationPesantren: null,
      },
      {
        volumeNumber: 1,
        pageNumber: 6,
        matanAr:
          'فَصْلٌ : شُرُوْطُ إِجْزَاءِ الْحَجَرِ ثَمَانِيَةٌ : أَنْ يَكُوْنَ بِثَلَاثَةِ أَحْجَارٍ ، وَأَنْ يُنَقِّيَ الْمَحَلَّ ، وَأَنْ لَا يَجِفَّ النَّجِسُ ، وَلَا يَنْتَقِلَ ، وَلَا يَطْرَأَ عَلَيْهِ آخَرُ ، وَلَا يُجَاوِزَ صَفْحَتَهُ وَحَشَفَتَهُ ، وَلَا يُصِيْبَهُ مَاءٌ ، وَأَنْ تَكُوْنَ الْأَحْجَارُ طَاهِرَةً .',
        syarahAr:
          'أي شروط كفاية الحجر في إزالة النجاسة عن السبيلين في باب الاستنجاء ثمانية شروط لا بد من اجتماعها جميعاً، فلو اختل شرط منها تعيّن الماء المطهر لإزالة العين والأثر (١).\n\nوالمراد بكونها بثلاثة أحجار أن يحصل بها ثلاث مسحات حتى لو كان ذلك بأطراف حجر واحد كبير ذي ثلاثة حواف متمايزة، إذ المقصود هو تعميم المحل بالمسح والتنقية التامة رعايةً لنظافة البدن وصحة الصلاة.',
        bodyDiacritizedAr:
          'أَيْ شُرُوْطُ كِفَايَةِ الْحَجَرِ فِي إِزَالَةِ النَّجَاسَةِ عَنِ السَّبِيْلَيْنِ فِي بَابِ الْاِسْتِنْجَاءِ ثَمَانِيَةُ شُرُوْطٍ لَا بُدَّ مِنَ اجْتِمَاعِهَا جَمِيْعًا، فَلَوِ اخْتَلَّ شَرْطٌ مِنْهَا تَعَيَّنَ الْمَاءُ الْمُطَهِّرُ لِإِزَالَةِ الْعَيْنِ وَالْأَثَرِ (١).\n\nوَالْمُرَادُ بِكَوْنِهَا بِثَلَاثَةِ أَحْجَارٍ أَنْ يَحْصُلَ بِهَا ثَلَاثُ مَسَحَاتٍ حَتَّى لَوْ كَانَ ذٰلِكَ بِأَطْرَافِ حَجَرٍ وَاحِدٍ كَبِيْرٍ ذِي ثَلَاثَةِ حَوَافَّ مُتَمَايِزَةٍ، إِذِ الْمَقْصُوْدُ هُوَ تَعْمِيْمُ الْمَحَلِّ بِالْمَسْحِ وَالتَّنْقِيَةِ التَّامَّةِ رِعَايَةً لِنَظَافَةِ الْبَدَنِ وَصِحَّةِ الصَّلَاةِ.',
        footnotesAr:
          '(١) ويلحق بالحجر كل جامد طاهر قالع غير محترم، كالورق المباح غير المكتوب عليه علم شرعي أو اسم معظم.',
        cachedTranslationModern: null,
        cachedTranslationPesantren: null,
      },
    ],
  },
  {
    id: 'book-tafsir-marah-labid',
    slug: 'tafsir-marah-labid',
    shamelaBookId: 12002,
    categoryId: 'mcat-3',
    categoryNameId: 'Tafsir al-Qur’an',
    coverTheme: 'navy',
    titleAr: 'مراح لبيد لكشف معنى القرآن المجيد',
    titleLatin: 'Tafsir Marah Labid (Tafsir al-Munir)',
    authorNameAr: 'محمد بن عمر نووي الجاوي البنتني',
    authorNameLatin: 'Syaikh Nawawi al-Bantani',
    editionInfo: '2 Jilid · Rujukan Utama Pesantren',
    totalPages: 1,
    totalVolumes: 2,
    syncStatus: 'partial',
    toc: [{ titleAr: 'تفسير سورة الفاتحة', volumeNumber: 1, pageNumber: 1 }],
    pages: [
      {
        volumeNumber: 1,
        pageNumber: 1,
        matanAr: 'سُوْرَةُ الْفَاتِحَةِ مَكِّيَّةٌ وَآيَاتُهَا سَبْعٌ',
        syarahAr:
          'سميت بالفاتحة لأنه يفتتح بها القرآن العظيم وتفتتح بها القراءة في الصلوات، وهي أم الكتاب لأن معاني القرآن ترجع إليها من الثناء والعبادة والهداية.',
        bodyDiacritizedAr:
          'سُمِّيَتْ بِالْفَاتِحَةِ لِأَنَّهُ يُفْتَتَحُ بِهَا الْقُرْآنُ الْعَظِيْمُ وَتُفْتَتَحُ بِهَا الْقِرَاءَةُ فِي الصَّلَوَاتِ، وَهِيَ أُمُّ الْكِتَابِ لِأَنَّ مَعَانِيَ الْقُرْآنِ تَرْجِعُ إِلَيْهَا مِنَ الثَّنَاءِ وَالْعِبَادَةِ وَالْهِدَايَةِ.',
        footnotesAr: '(١) وتسمى أيضاً بالسبع المثاني لأنها سبع آيات وتثنى في كل ركعة.',
        cachedTranslationModern:
          'Dinamakan al-Fatihah karena dengannyalah Al-Qur’an dibuka dan bacaan dalam salat dimulai. Ia juga disebut Ummul Kitab karena seluruh makna pokok Al-Qur’an bermuara padanya: pujian, peribadatan, dan permohonan hidayah.',
        cachedTranslationPesantren: null,
      },
    ],
  },
  {
    id: 'book-adabul-alim',
    slug: 'adabul-alim-wal-mutaallim',
    shamelaBookId: null,
    categoryId: 'mcat-23',
    categoryNameId: 'Tasawuf, Adab & Dzikir',
    coverTheme: 'gold',
    titleAr: 'آداب العالم والمتعلم',
    titleLatin: 'Adabul ‘Alim wal Muta’allim',
    authorNameAr: 'محمد هاشم أشعري',
    authorNameLatin: 'KH. Hasyim Asy’ari',
    editionInfo: 'Tahqiq Tebuireng · Edisi Digital',
    totalPages: 1,
    totalVolumes: 1,
    syncStatus: 'complete',
    toc: [{ titleAr: 'في فضل العلم والعلماء', volumeNumber: 1, pageNumber: 1 }],
    pages: [
      {
        volumeNumber: 1,
        pageNumber: 1,
        matanAr: 'بَابٌ فِي بَيَانِ فَضْلِ الْعِلْمِ وَالْعُلَمَاءِ',
        syarahAr:
          'واعلم أن أرفع مراتب الإنسان بعد النبوة درجة العلم والتعليم، وأن من عمل بما علم أورثه الله علم ما لم يعلم، ويجب على طالب العلم أن يطهر قلبه من كل غش ودغل.',
        bodyDiacritizedAr:
          'وَاعْلَمْ أَنَّ أَرْفَعَ مَرَاتِبِ الْإِنْسَانِ بَعْدَ النُّبُوَّةِ دَرَجَةُ الْعِلْمِ وَالتَّعْلِيْمِ، وَأَنَّ مَنْ عَمِلَ بِمَا عَلِمَ أَوْرَثَهُ اللّٰهُ عِلْمَ مَا لَمْ يَعْلَمْ، وَيَجِبُ عَلَى طَالِبِ الْعِلْمِ أَنْ يُطَهِّرَ قَلْبَهُ مِنْ كُلِّ غِشٍّ وَدَغَلٍ.',
        footnotesAr: '(١) نقلاً عن منهج السلف الصالح في أدب الطلب وحرمة أهل العلم.',
        cachedTranslationModern:
          'Ketahuilah bahwa derajat manusia tertinggi setelah kenabian adalah derajat ilmu dan pengajaran. Barang siapa mengamalkan apa yang ia ketahui, Allah akan menganugerahkan kepadanya ilmu yang sebelumnya belum ia ketahui. Oleh karena itu, seorang penuntut ilmu wajib menyucikan hatinya dari segala bentuk kecurangan dan penyakit batin.',
        cachedTranslationPesantren: null,
      },
    ],
  },
  {
    id: 'book-manhaj-dzawin-nadzar',
    slug: 'manhaj-dzawin-nadzar',
    shamelaBookId: 12004,
    categoryId: 'mcat-10',
    categoryNameId: 'Ulumul Hadis',
    coverTheme: 'maroon',
    titleAr: 'منهج ذوي النظر في شرح منظومة علم الأثر',
    titleLatin: 'Manhaj Dzawin Nadzar',
    authorNameAr: 'محمد محفوظ بن عبد الله الترمسي',
    authorNameLatin: 'Syaikh Mahfudz at-Tarmasi',
    editionInfo: 'Syarah Alfiyah as-Suyuthi · Musthalah Hadis',
    totalPages: 1,
    totalVolumes: 1,
    syncStatus: 'partial',
    toc: [{ titleAr: 'مقدمة في علوم الحديث', volumeNumber: 1, pageNumber: 1 }],
    pages: [
      {
        volumeNumber: 1,
        pageNumber: 1,
        matanAr: 'عِلْمُ الْحَدِيْثِ ذُوْ قَوَانِيْنَ تُحَدّ * يُدْرَى بِهَا أَحْوَالُ مَتْنٍ وَسَنَدْ',
        syarahAr:
          'إن علم الحديث دراية من أشرف العلوم الشرعية لأنه الميزان الذي تعرف به صحة النقل عن سيد المرسلين صلى الله عليه وسلم وتمييز المقبول من المردود.',
        bodyDiacritizedAr:
          'إِنَّ عِلْمَ الْحَدِيْثِ دِرَايَةً مِنْ أَشْرَفِ الْعُلُوْمِ الشَّرْعِيَّةِ لِأَنَّهُ الْمِيْزَانُ الَّذِي تُعْرَفُ بِهِ صِحَّةُ النَّقْلِ عَنْ سَيِّدِ الْمُرْسَلِيْنَ صَلَّى اللّٰهُ عَلَيْهِ وَسَلَّمَ وَتَمْيِيْزُ الْمَقْبُوْلِ مِنَ الْمَرْدُوْدِ.',
        footnotesAr: '(١) المنظومة للإمام جلال الدين السيوطي رحمه الله تعالى.',
        cachedTranslationModern:
          'Ilmu hadis dirayah merupakan salah satu ilmu syariat paling mulia karena ia menjadi timbangan untuk memastikan keabsahan periwayatan dari Nabi ﷺ serta membedakan riwayat yang diterima (maqbul) dari yang tertolak (mardud).',
        cachedTranslationPesantren: null,
      },
    ],
  },
  {
    id: 'book-sabilal-muhtadin',
    slug: 'sabilal-muhtadin',
    shamelaBookId: null,
    categoryId: 'mcat-16',
    categoryNameId: 'Fikih Syafi’i',
    coverTheme: 'leather',
    titleAr: 'سبيل المهتدين للتفقه في أمر الدين',
    titleLatin: 'Sabilal Muhtadin',
    authorNameAr: 'محمد أرشد بن عبد الله البنجري',
    authorNameLatin: 'Syekh M. Arsyad al-Banjari',
    editionInfo: 'Edisi Melayu Jawi & Arab · Martapura',
    totalPages: 1,
    totalVolumes: 2,
    syncStatus: 'complete',
    toc: [{ titleAr: 'كتاب الطهارة', volumeNumber: 1, pageNumber: 1 }],
    pages: [
      {
        volumeNumber: 1,
        pageNumber: 1,
        matanAr: 'كِتَابُ الطَّهَارَةِ: أَقْسَامُ الْمِيَاهِ الَّتِي يَجُوْزُ التَّطْهِيْرُ بِهَا سَبْعَةٌ',
        syarahAr:
          'المياه التي يصح التطهير بها سبعة أنواع: ماء السماء، وماء البحر، وماء النهر، وماء البئر، وماء العين، وماء الثلج، وماء البرد، وهي تنقسم باعتبار حكمها إلى طهور وطاهر ومتنجس.',
        bodyDiacritizedAr:
          'اَلْمِيَاهُ الَّتِي يَصِحُّ التَّطْهِيْرُ بِهَا سَبْعَةُ أَنْوَاعٍ: مَاءُ السَّمَاءِ، وَمَاءُ الْبَحْرِ، وَمَاءُ النَّهْرِ، وَمَاءُ الْبِئْرِ، وَمَاءُ الْعَيْنِ، وَمَاءُ الثَّلْجِ، وَمَاءُ الْبَرَدِ، وَهِيَ تَنْقَسِمُ بِاعْتِبَارِ حُكْمِهَا إِلَى طَهُوْرٍ وَطَاهِرٍ وَمُتَنَجِّسٍ.',
        footnotesAr: '(١) جمع الشيخ أرشد البنجري هذا الباب على معتمد مذهب الإمام الشافعي.',
        cachedTranslationModern:
          'Air yang sah digunakan untuk bersuci berjumlah tujuh macam: air hujan, air laut, air sungai, air sumur, air mata air, air salju, dan air embun/es. Ditinjau dari hukumnya, ia terbagi menjadi air thahur (suci menyucikan), thahir (suci tidak menyucikan), dan mutanajjis.',
        cachedTranslationPesantren: null,
      },
    ],
  },
];
