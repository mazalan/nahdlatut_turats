export interface IslandPreset {
  id: string;
  label: string;
  scale: number;
  translateX: number;
  translateY: number;
}

export const ISLAND_PRESETS: readonly IslandPreset[] = [
  { id: 'all', label: 'Nusantara', scale: 1, translateX: 0, translateY: 0 },
  { id: 'sumatra', label: 'Sumatra', scale: 2.3, translateX: 430, translateY: 40 },
  { id: 'jawa', label: 'Jawa', scale: 3.1, translateX: 165, translateY: -225 },
  { id: 'kalimantan', label: 'Kalimantan', scale: 2.5, translateX: 85, translateY: 75 },
  { id: 'sulawesi', label: 'Sulawesi', scale: 2.8, translateX: -190, translateY: 20 },
  { id: 'balinusa', label: 'Bali–Nusa', scale: 3.2, translateX: -165, translateY: -260 },
  { id: 'malukupapua', label: 'Maluku–Papua', scale: 2.1, translateX: -480, translateY: 0 },
];

const GEO_TO_CANONICAL: Readonly<Record<string, string>> = {
  'DI. ACEH': 'ACEH',
  'ACEH': 'ACEH',
  'NANGGROE ACEH DARUSSALAM': 'ACEH',
  'PROBANTEN': 'BANTEN',
  'BANTEN': 'BANTEN',
  'DAERAH ISTIMEWA YOGYAKARTA': 'DI YOGYAKARTA',
  'D.I. YOGYAKARTA': 'DI YOGYAKARTA',
  'YOGYAKARTA': 'DI YOGYAKARTA',
  'NUSATENGGARA BARAT': 'NUSA TENGGARA BARAT',
  'NUSA TENGGARA BARAT': 'NUSA TENGGARA BARAT',
  'NUSA TENGGARA TIMUR': 'NUSA TENGGARA TIMUR',
  'BANGKA BELITUNG': 'KEPULAUAN BANGKA BELITUNG',
  'KEPULAUAN BANGKA BELITUNG': 'KEPULAUAN BANGKA BELITUNG',
  'IRIAN JAYA BARAT': 'PAPUA BARAT',
  'IRIAN JAYA TENGAH': 'PAPUA TENGAH',
  'IRIAN JAYA TIMUR': 'PAPUA',
  'DKI JAKARTA': 'DKI JAKARTA',
  'JAKARTA RAYA': 'DKI JAKARTA',
};

const PROVINCE_ROLLUP: Readonly<Record<string, string>> = {
  'KEPULAUAN RIAU': 'RIAU',
  'KALIMANTAN UTARA': 'KALIMANTAN TIMUR',
  'SULAWESI BARAT': 'SULAWESI SELATAN',
  'PAPUA SELATAN': 'PAPUA',
  'PAPUA PEGUNUNGAN': 'PAPUA',
  'PAPUA BARAT DAYA': 'PAPUA BARAT',
};

export function normalizeProvinceKey(rawName: string | null | undefined): string {
  if (!rawName) return 'LAINNYA';
  const clean = rawName
    .toUpperCase()
    .replace(/\bPROVINSI\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const mapped = GEO_TO_CANONICAL[clean] ?? clean;
  return PROVINCE_ROLLUP[mapped] ?? mapped;
}

export function formatProvinceDisplay(canonicalKey: string): string {
  const special: Readonly<Record<string, string>> = {
    'DKI JAKARTA': 'DKI Jakarta',
    'DI YOGYAKARTA': 'DI Yogyakarta',
    'ACEH': 'Aceh',
  };
  if (special[canonicalKey]) return special[canonicalKey];
  return canonicalKey
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}
