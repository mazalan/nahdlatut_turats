'use client';

import {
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

interface DashboardChartsProps {
  rumpunBreakdown: { name: string; total: number }[];
  postStatusBreakdown: {
    name: string;
    value: number;
    tone: 'emerald' | 'gold' | 'sky' | 'neutral';
  }[];
}

const LIGHT_TONES: Readonly<Record<'emerald' | 'gold' | 'sky' | 'neutral', string>> = {
  emerald: '#0c3b2e',
  gold: '#c29642',
  sky: '#3b82f6',
  neutral: '#7d8a84',
};

const DARK_TONES: Readonly<Record<'emerald' | 'gold' | 'sky' | 'neutral', string>> = {
  emerald: '#2ea07d',
  gold: '#e0be73',
  sky: '#60a5fa',
  neutral: '#6a7f76',
};

export function DashboardCharts({ rumpunBreakdown, postStatusBreakdown }: DashboardChartsProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const gridColor = isDark ? '#1e322b' : '#e4dbc5';
  const axisColor = isDark ? '#93a79e' : '#596760';
  const barColor = isDark ? '#2ea07d' : '#0c3b2e';
  const tonePalette = isDark ? DARK_TONES : LIGHT_TONES;

  const tooltipStyle = {
    backgroundColor: isDark ? '#13211c' : '#fdfbf6',
    borderColor: isDark ? '#243931' : '#e2d5b8',
    borderRadius: '12px',
    color: isDark ? '#ece6d8' : '#16211d',
    fontSize: '12px',
  };

  const pieData = postStatusBreakdown.filter((item) => item.value > 0);
  const cleanRumpun = rumpunBreakdown.map((r) => ({
    name: r.name.replace(/[,،\s]+$/, '').trim(),
    total: r.total,
  }));

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs lg:col-span-2">
        <div className="mb-3">
          <h2 className="font-serif text-lg font-semibold text-fg">
            Sebaran Kitab per Rumpun Keilmuan
          </h2>
          <p className="text-xs text-fg-muted">Agregasi real-time langsung dari PostgreSQL.</p>
        </div>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={cleanRumpun} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey="name" stroke={axisColor} fontSize={11} />
              <YAxis stroke={axisColor} fontSize={11} />
              <Tooltip
                cursor={{ fill: isDark ? 'rgba(46, 160, 125, 0.12)' : 'rgba(12, 59, 46, 0.06)' }}
                contentStyle={tooltipStyle}
              />
              <Bar dataKey="total" name="Jumlah Kitab" fill={barColor} radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
        <div className="mb-3">
          <h2 className="font-serif text-lg font-semibold text-fg">Komposisi Wacana</h2>
          <p className="text-xs text-fg-muted">Status artikel, berita &amp; resensi.</p>
        </div>
        {pieData.length === 0 ? (
          <div className="flex h-[240px] items-center justify-center rounded-xl border border-dashed border-line text-xs text-fg-muted">
            Belum ada postingan tersimpan.
          </div>
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                >
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={tonePalette[entry.tone]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
