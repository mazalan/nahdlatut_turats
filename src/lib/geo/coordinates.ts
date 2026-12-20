export type LngLat = [number, number];

export const MAKKAH_COORD: LngLat = [39.8262, 21.4225];

export const PROVINCE_COORDS: Readonly<Record<string, LngLat>> = {
  'ACEH': [95.3238, 5.5483],
  'SUMATERA UTARA': [98.6722, 3.5952],
  'SUMATERA BARAT': [100.3543, -0.9471],
  'RIAU': [101.4478, 0.5071],
  'KEPULAUAN RIAU': [104.4578, 0.9188],
  'JAMBI': [103.6131, -1.6101],
  'SUMATERA SELATAN': [104.7754, -2.9761],
  'KEPULAUAN BANGKA BELITUNG': [106.1133, -2.1291],
  'BENGKULU': [102.2608, -3.7928],
  'LAMPUNG': [105.2667, -5.4292],
  'BANTEN': [106.1503, -6.1201],
  'DKI JAKARTA': [106.8456, -6.2088],
  'JAWA BARAT': [107.6191, -6.9175],
  'JAWA TENGAH': [110.4203, -6.9667],
  'DI YOGYAKARTA': [110.3695, -7.7956],
  'JAWA TIMUR': [112.2384, -7.5468],
  'BALI': [115.1889, -8.4095],
  'NUSA TENGGARA BARAT': [116.1165, -8.5833],
  'NUSA TENGGARA TIMUR': [123.607, -10.1772],
  'KALIMANTAN BARAT': [109.3425, -0.0263],
  'KALIMANTAN TENGAH': [113.9213, -2.2161],
  'KALIMANTAN SELATAN': [114.851, -3.4146],
  'KALIMANTAN TIMUR': [117.1536, -0.5022],
  'KALIMANTAN UTARA': [117.3672, 2.8375],
  'SULAWESI UTARA': [124.8421, 1.4748],
  'GORONTALO': [123.0585, 0.5435],
  'SULAWESI TENGAH': [119.8707, -0.8917],
  'SULAWESI BARAT': [118.8885, -2.677],
  'SULAWESI SELATAN': [119.4327, -5.1477],
  'SULAWESI TENGGARA': [122.5151, -3.9985],
  'MALUKU': [128.1814, -3.6954],
  'MALUKU UTARA': [127.3875, 0.7893],
  'PAPUA': [140.7181, -2.5337],
  'PAPUA BARAT': [134.081, -0.8615],
  'PAPUA TENGAH': [135.4979, -3.3688],
};

export interface CameraPreset {
  id: string;
  label: string;
  center: LngLat;
  zoom: number;
  pitch?: number;
}

export const MAP_CAMERA_PRESETS: readonly CameraPreset[] = [
  { id: 'all', label: 'Nusantara', center: [115.5, -2.5], zoom: 4.15, pitch: 18 },
  { id: 'sumatra', label: 'Sumatra', center: [100.8, 0.2], zoom: 5.5, pitch: 20 },
  { id: 'jawa', label: 'Jawa', center: [109.8, -7.2], zoom: 6.4, pitch: 26 },
  { id: 'kalimantan', label: 'Kalimantan', center: [114.2, -0.8], zoom: 5.4, pitch: 16 },
  { id: 'sulawesi', label: 'Sulawesi', center: [120.8, -2.2], zoom: 5.6, pitch: 16 },
  { id: 'balinusa', label: 'Bali–Nusa', center: [118.2, -8.8], zoom: 6.0, pitch: 18 },
  { id: 'haramain', label: 'Jalur Haramain', center: [76.5, 9.0], zoom: 2.45, pitch: 20 },
];

export function buildCurvedArc(from: LngLat, to: LngLat, steps = 42): LngLat[] {
  const pts: LngLat[] = [];
  const midLng = (from[0] + to[0]) / 2;
  const dist = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const midLat = (from[1] + to[1]) / 2 + Math.min(18, dist * 0.16);

  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const inv = 1 - t;
    const lng = inv * inv * from[0] + 2 * inv * t * midLng + t * t * to[0];
    const lat = inv * inv * from[1] + 2 * inv * t * midLat + t * t * to[1];
    pts.push([lng, lat]);
  }
  return pts;
}
