import type { Metadata } from 'next';
import { SanadGraphClient } from '@/components/features/sanad/SanadGraphClient';
import { getSanadGraphData } from '@/lib/dal/peta';
import { buildBreadcrumbJsonLd, serializeJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Peta Interaktif Jaringan Sanad Ulama Nusantara',
  description:
    'Kanvas interaktif tak terbatas untuk menelusuri rantai sanad keilmuan ulama Nusantara dari Haramain hingga pesantren modern.',
  alternates: { canonical: '/peta-sanad' },
};

export default async function PetaSanadPage({
  searchParams,
}: {
  searchParams: Promise<{ focus?: string }>;
}) {
  const [sp, data] = await Promise.all([searchParams, getSanadGraphData()]);
  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Peta Sanad', path: '/peta-sanad' },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumb) }}
      />
      <SanadGraphClient
        nodesData={data.nodes}
        edgesData={data.edges}
        fields={data.fields}
        source={data.source}
        initialFocusSlug={sp.focus}
      />
    </>
  );
}
