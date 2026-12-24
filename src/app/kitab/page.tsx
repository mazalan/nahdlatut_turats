import type { Metadata } from 'next';
import Link from 'next/link';
import { MaktabahCatalogClient } from '@/components/features/maktabah/MaktabahCatalogClient';
import { MaktabahPortalShell } from '@/components/features/maktabah/MaktabahPortalShell';
import { queryMaktabahBooks } from '@/lib/maktabah/reader-service';
import { buildBreadcrumbJsonLd, serializeJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Maktabah Kitab Online — Koleksi Turats Klasik',
  description:
    'Baca kitab kuning & turats klasik dengan tata letak kertas putih modern (Matan, Syarah, Hasyiyah), daftar isi Fihris RTL, dan toggle harakat.',
  alternates: { canonical: '/kitab' },
};

export default async function MaktabahCatalogPage() {
  const initialData = await queryMaktabahBooks({ page: 1, limit: 24 });
  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Maktabah Kitab', path: '/kitab' },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumb) }}
      />

      <section className="hero-pattern border-b-2 border-gold-500/45 py-11 text-parchment-50">
        <div className="mx-auto max-w-[1360px] px-5">
          <div className="mb-2 text-xs text-parchment-50/75">
            <Link href="/" className="hover:text-gold-300">
              Beranda
            </Link>{' '}
            › <span>Maktabah Kitab</span>
          </div>
          <h1 className="font-serif text-[30px] font-semibold tracking-tight sm:text-[42px]">
            Maktabah Kitab Klasik &amp; Pesantren
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-parchment-50/80">
            Pengalaman membaca kitab dengan atmosfer kertas putih modern: pemisahan Matan, Syarah,
            dan Hasyiyah yang lega, navigasi Fihris Arab RTL, serta mode gundul dan berharakat.
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-[1360px] px-5 py-8">
        <MaktabahPortalShell>
          <MaktabahCatalogClient
            categories={initialData.categories}
            initialData={{
              source: initialData.source,
              items: initialData.items,
              total: initialData.total,
              totalAll: initialData.totalAll,
              page: initialData.page,
              limit: initialData.limit,
              totalPages: initialData.totalPages,
              categoryCounts: initialData.categoryCounts,
            }}
          />
        </MaktabahPortalShell>
      </main>
    </>
  );
}
