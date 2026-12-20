'use client';

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from 'next-themes';

const GROWTH_DATA = [
  { bulan: 'Jul', kitab: 1035, pembaca: 2400 },
  { bulan: 'Agu', kitab: 2150, pembaca: 3800 },
  { bulan: 'Sep', kitab: 3900, pembaca: 5100 },
  { bulan: 'Okt', kitab: 5123, pembaca: 6900 },
  { bulan: 'Nov', kitab: 6420, pembaca: 8700 },
  { bulan: 'Des', kitab: 7300, pembaca: 11400 },
];

const RUMPUN_DATA = [
  { rumpun: 'Hadis', total: 1420 },
  { rumpun: 'Fikih', total: 1680 },
  { rumpun: 'Qur’an', total: 890 },
  { rumpun: 'Akidah', total: 960 },
  { rumpun: 'Tarikh', total: 1120 },
  { rumpun: 'Lughah', total: 810 },
  { rumpun: 'Umum', total: 420 },
];

const DIGITIZE_STATUS_DATA = [
  { name: 'Tersahihkan', value: 48, color: '#0c3b2e' },
  { name: 'Hasil OCR', value: 27, color: '#c29642' },
  { name: 'Antre OCR', value: 20, color: '#5c8a7a' },
  { name: 'Gagal / Retry', value: 5, color: '#b94a48' },
];

const DIGITIZE_STATUS_DARK = [
  { name: 'Tersahihkan', value: 48, color: '#2ea07d' },
  { name: 'Hasil OCR', value: 27, color: '#e0be73' },
  { name: 'Antre OCR', value: 20, color: '#4d7367' },
  { name: 'Gagal / Retry', value: 5, color: '#e06c6a' },
];

export function ShowcaseCharts() {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const gridColor = isDark ? '#1e322b' : '#e4dbc5';
  const axisColor = isDark ? '#93a79e' : '#596760';
  const brandColor = isDark ? '#2ea07d' : '#0c3b2e';
  const goldColor = isDark ? '#e0be73' : '#c29642';
  const tooltipStyle = {
    backgroundColor: isDark ? '#13211c' : '#fdfbf6',
    borderColor: isDark ? '#243931' : '#e2d5b8',
    borderRadius: '12px',
    color: isDark ? '#ece6d8' : '#16211d',
    fontSize: '12px',
  };
  const pieData = isDark ? DIGITIZE_STATUS_DARK : DIGITIZE_STATUS_DATA;

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs lg:col-span-2">
        <div className="mb-4">
          <h3 className="font-serif text-lg font-semibold text-fg">
            Pertumbuhan Indeksasi Kitab &amp; Pembaca
          </h3>
          <p className="text-xs text-fg-muted">
            Contoh AreaChart responsif yang otomatis menyesuaikan kontras Light / Dark mode.
          </p>
        </div>
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={GROWTH_DATA} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="ntGradBrand" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={brandColor} stopOpacity={0.38} />
                  <stop offset="95%" stopColor={brandColor} stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="ntGradGold" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={goldColor} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={goldColor} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey="bulan" stroke={axisColor} fontSize={12} />
              <YAxis stroke={axisColor} fontSize={12} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Area
                type="monotone"
                dataKey="pembaca"
                name="Pembaca Aktif"
                stroke={goldColor}
                strokeWidth={2.2}
                fillOpacity={1}
                fill="url(#ntGradGold)"
              />
              <Area
                type="monotone"
                dataKey="kitab"
                name="Kitab Terindeks"
                stroke={brandColor}
                strokeWidth={2.2}
                fillOpacity={1}
                fill="url(#ntGradBrand)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
        <h3 className="font-serif mb-1 text-lg font-semibold text-fg">
          Sebaran 7 Rumpun Kitab
        </h3>
        <p className="mb-4 text-xs text-fg-muted">BarChart dengan sudut lembut &amp; tooltip adaptif.</p>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={RUMPUN_DATA} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey="rumpun" stroke={axisColor} fontSize={11} />
              <YAxis stroke={axisColor} fontSize={11} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="total" name="Jumlah Kitab" fill={brandColor} radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
        <h3 className="font-serif mb-1 text-lg font-semibold text-fg">
          Komposisi Studio Digitalisasi
        </h3>
        <p className="mb-4 text-xs text-fg-muted">Donut PieChart untuk monitoring pentashihan.</p>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={pieData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={56}
                outerRadius={88}
                paddingAngle={3}
              >
                {pieData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
