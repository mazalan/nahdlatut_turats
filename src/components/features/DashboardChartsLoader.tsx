'use client';

import dynamic from 'next/dynamic';

export const DashboardChartsClient = dynamic(
  () => import('./DashboardCharts').then((m) => m.DashboardCharts),
  {
    ssr: false,
    loading: () => (
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="skeleton-shimmer h-[300px] rounded-2xl lg:col-span-2" />
        <div className="skeleton-shimmer h-[300px] rounded-2xl" />
      </div>
    ),
  },
);
