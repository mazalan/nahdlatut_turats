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
import type { AiAnalyticsBundle } from '@/lib/services/ai-ops';

const PIE_COLORS = ['#0c3b2e', '#c29642', '#2ea07d', '#3b82f6', '#a855f7', '#e11d48'];

const FEATURE_LABELS: Readonly<Record<string, string>> = {
  translate: 'Terjemah',
  diacritize: 'Tasykil',
  ocr: 'Vision OCR',
};

export function AiAnalyticsCharts({ analytics }: { analytics: AiAnalyticsBundle }) {
  const dailyData = analytics.daily.map((d) => ({
    ...d,
    shortDate: d.date.slice(5),
  }));

  const featureData = analytics.byFeature.map((f) => ({
    name: FEATURE_LABELS[f.label] ?? f.label,
    value: f.requests,
    tokens: f.tokens,
  }));

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs lg:col-span-2">
        <div className="mb-4">
          <h3 className="font-serif text-lg font-semibold text-fg">
            Tren Permintaan AI ({analytics.days} Hari Terakhir)
          </h3>
          <p className="text-[11px] text-fg-muted">
            Distribusi harian Terjemah, Tasykil Harakat, dan Vision OCR.
          </p>
        </div>

        {dailyData.length === 0 ? (
          <div className="flex h-[260px] items-center justify-center rounded-xl border border-dashed border-line text-xs text-fg-muted">
            Belum ada aktivitas pemakaian AI pada rentang waktu ini.
          </div>
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis
                  dataKey="shortDate"
                  tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                  axisLine={{ stroke: 'var(--chart-grid)' }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                  axisLine={{ stroke: 'var(--chart-grid)' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface-card)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: 'var(--text-primary)',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="translate" name="Terjemah" stackId="a" fill="#0c3b2e" radius={[0, 0, 0, 0]} />
                <Bar dataKey="diacritize" name="Tasykil" stackId="a" fill="#c29642" radius={[0, 0, 0, 0]} />
                <Bar dataKey="ocr" name="Vision OCR" stackId="a" fill="#2ea07d" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
        <div className="mb-4">
          <h3 className="font-serif text-lg font-semibold text-fg">Proporsi per Fitur</h3>
          <p className="text-[11px] text-fg-muted">
            Perbandingan jumlah request antar layanan AI.
          </p>
        </div>

        {featureData.length === 0 ? (
          <div className="flex h-[260px] items-center justify-center rounded-xl border border-dashed border-line text-xs text-fg-muted">
            Belum ada data fitur.
          </div>
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={featureData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="45%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                >
                  {featureData.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface-card)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: 'var(--text-primary)',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
