import type { Metadata } from 'next';
import { DesignShowcaseClient } from '@/components/features/showcase/DesignShowcaseClient';

export const metadata: Metadata = {
  title: 'Living UI & Layout Showcase',
  description:
    'Halaman referensi interaktif Design System Nahdlatut Turats: komponen UI, Dark Mode, TanStack DataTable, Recharts, Motion, dan variasi layout.',
  robots: { index: false, follow: false },
};

export default function ShowcasePage() {
  return <DesignShowcaseClient />;
}
