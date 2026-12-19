import type { Metadata } from 'next';
import Link from 'next/link';
import { UlamaDirectoryClient } from '@/components/features/UlamaDirectoryClient';
import { ULAMA_PROFILES } from '@/lib/data/seed-content';
import { buildBreadcrumbJsonLd } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Direktori & Biografi Ulama Nusantara',
  description:
    'Telusuri ulama Nusantara berdasarkan provinsi, kabupaten/kota, kecamatan, pesantren, dan bidang keilmuan beserta jaringan sanadnya.',
  alternates: { canonical: '/ulama' },
};

export default function UlamaPage() {
  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Direktori Ulama', path: '/ulama' },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }}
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
        </div>
      </section>

      <main className="mx-auto max-w-[1320px] px-5 pb-12">
        <UlamaDirectoryClient profiles={ULAMA_PROFILES} />
      </main>
    </>
  );
}
