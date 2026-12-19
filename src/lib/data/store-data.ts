export interface StoreVariant {
  label: string;
  price: number;
}

export interface StoreProduct {
  slug: string;
  title: string;
  arabicTitle: string;
  subtitle: string;
  author: string;
  category: string;
  badge: string;
  theme: 'green' | 'brown' | 'cream' | 'navy';
  basePrice: number;
  inStock: boolean;
  pages: string;
  description: string;
  variants: readonly StoreVariant[];
}

export const STORE_PRODUCTS: readonly StoreProduct[] = [
  {
    slug: 'tafsir-marah-labid',
    title: 'Tafsir Marah Labid (2 Jilid Luxe)',
    arabicTitle: 'تَفْسِيْرُ مَرَاحِ لَبِيْدٍ',
    subtitle: 'Edisi Kritis & Terjemah',
    author: 'Syaikh Nawawi al-Bantani',
    category: 'Edisi Kritis',
    badge: 'Pre-Order',
    theme: 'green',
    basePrice: 345000,
    inStock: true,
    pages: '1.120 hlm (2 jilid)',
    description:
      'Karya tafsir monumental ulama Banten abad ke-19 hasil tahqiq Tim Ahli Nahdlatut Turats di atas kertas bookpaper krem ramah mata.',
    variants: [
      { label: 'Hardcover 2 Jilid', price: 345000 },
      { label: 'Box Set Kolektor', price: 490000 },
      { label: 'E-Book Digital', price: 120000 },
    ],
  },
  {
    slug: 'siraj-ath-thalibin-edisi-kritis',
    title: 'Siraj ath-Thalibin — Edisi Kritis',
    arabicTitle: 'سِرَاجُ الطَّالِبِيْنَ',
    subtitle: 'Hardcover · 2 Vol',
    author: 'Syekh Ihsan Jampes',
    category: 'Edisi Kritis',
    badge: 'Terlaris',
    theme: 'green',
    basePrice: 285000,
    inStock: true,
    pages: '980 hlm (2 jilid)',
    description:
      'Edisi kritis syarah Minhaj al-‘Abidin lengkap dengan catatan perbandingan naskah Jampes dan Tremas.',
    variants: [
      { label: 'Hardcover 2 Jilid', price: 285000 },
      { label: 'E-Book Digital', price: 95000 },
    ],
  },
  {
    slug: 'kasyifatus-saja-tahqiq',
    title: 'Kasyifatus Saja — Edisi Tahqiq',
    arabicTitle: 'كَاشِفَةُ السَّجَا',
    subtitle: 'Tahqiq Nusantara',
    author: 'Syaikh Nawawi al-Bantani',
    category: 'Kitab Kuning',
    badge: 'Tersedia',
    theme: 'brown',
    basePrice: 135000,
    inStock: true,
    pages: '420 hlm',
    description:
      'Syarah Safinatun Naja dengan tahqiq cetakan batu Makkah 1305 H dan indeks tematik fikih.',
    variants: [
      { label: 'Hardcover', price: 135000 },
      { label: 'Softcover', price: 95000 },
    ],
  },
  {
    slug: 'sabilal-muhtadin-faksimili',
    title: 'Sabilal Muhtadin — Faksimili Arsip',
    arabicTitle: 'سَبِيْلُ الْمُهْتَدِيْنَ',
    subtitle: '2 Jilid Luxe',
    author: 'Syekh Arsyad al-Banjari',
    category: 'Faksimili',
    badge: 'Kolektor',
    theme: 'cream',
    basePrice: 320000,
    inStock: true,
    pages: '640 hlm',
    description:
      'Replika arsip beresolusi tinggi naskah fikih Melayu Jawi abad ke-18 dari koleksi Martapura.',
    variants: [
      { label: 'Edisi Faksimili', price: 320000 },
      { label: 'Box Set Arsip', price: 480000 },
    ],
  },
];

export function getProductBySlug(slug: string): StoreProduct | undefined {
  return STORE_PRODUCTS.find((p) => p.slug === slug);
}
