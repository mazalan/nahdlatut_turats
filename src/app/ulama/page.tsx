import type { Metadata } from 'next';
import Link from 'next/link';
import { UlamaDirectoryClient } from '@/components/features/UlamaDirectoryClient';
import { getPublicUlamaList } from '@/lib/dal/public-modules';
import { buildBreadcrumbJsonLd, serializeJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Direktori & Biografi Ulama Nusantara',
  description:
    'Telusuri ulama Nusantara berdasarkan provinsi, kabupaten/kota, kecamatan, pesantren, dan bidang keilmuan beserta jaringan sanadnya.',
  alternates: { canonical: '/ulama' },
};

export default async function UlamaPage() {
  const profiles = await getPublicUlamaList();
  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Direktori Ulama', path: '/ulama' },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumb) }}
      />
      <section className="hero-pattern border-b-2 border-gold-500/45 pt-11 pb-16 text-parchment-50">
        <div className="mx-auto max-w-[1320px] px-5">
          <div className="mb-2 text-xs text-parchment-50/75">
            <Link href="/" className="hover:text-gold-300">
              Beranda
            </Link>{' '}
            › <span>Direktori Ulama Nusantara</span>
          </div>
          <h1 className="font-serif text-[30px] font-semibold tracking-tight sm:text-[40px]">
            Direktori &amp; Biografi Ulama Nusantara
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-parchment-50/80">
            Menelusuri jejak perjuangan, sanad keilmuan, dan warisan karya para guru, kiai, syekh,
            dan mufti di seluruh penjuru Nusantara.
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Link
              href="/ulama/indeks"
              className="inline-flex h-10 items-center rounded-full bg-gold-500 px-5 text-xs font-bold text-emerald-950 transition hover:bg-gold-400"
            >
              Indeks A–Z / أ–ي &amp; Karya →
            </Link>
            <Link
              href="/peta-sanad"
              className="inline-flex h-10 items-center rounded-full border border-parchment-50/35 px-5 text-xs font-semibold text-parchment-50 transition hover:border-gold-300 hover:text-gold-300"
            >
              Peta Sanad Nusantara
            </Link>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-[1320px] px-5 pb-12">
        <UlamaDirectoryClient profiles={profiles} />
      </main>
    </>
  );
}
