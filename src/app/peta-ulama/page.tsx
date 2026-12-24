import type { Metadata } from 'next';
import { PetaUlamaClient } from '@/components/features/PetaUlamaClient';
import { getUlamaMapData } from '@/lib/dal/peta';
import { buildBreadcrumbJsonLd, serializeJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Peta Ulama Nusantara Interaktif',
  description:
    'Visualisasi interaktif persebaran geografis ulama Nusantara lintas provinsi, bidang keilmuan, dan abad.',
  alternates: { canonical: '/peta-ulama' },
};

export default async function PetaUlamaPage() {
  const data = await getUlamaMapData();
  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Peta Ulama Nusantara', path: '/peta-ulama' },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumb) }}
      />
      <PetaUlamaClient items={data.items} fields={data.fields} source={data.source} />
    </>
  );
}
