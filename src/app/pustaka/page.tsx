import type { Metadata } from 'next';
import Link from 'next/link';
import { PustakaCatalogClient } from '@/components/features/PustakaCatalogClient';
import { MANUSCRIPTS } from '@/lib/data/turats-data';
import { buildBreadcrumbJsonLd, serializeJsonLd } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Pustaka Digital & Manuskrip Nusantara',
  description:
    'Katalog digitalisasi manuskrip kuno dan kitab ulama Nusantara dengan viewer paralel transkripsi Pegon, transliterasi Latin, dan catatan tahqiq.',
  alternates: { canonical: '/pustaka' },
};

export default function PustakaPage() {
  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Pustaka Digital', path: '/pustaka' },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumb) }}
      />
      <section className="hero-pattern border-b-2 border-gold-500/45 py-11 text-parchment-50">
        <div className="mx-auto max-w-[1320px] px-5">
          <div className="mb-2 text-xs text-parchment-50/75">
            <Link href="/" className="hover:text-gold-300">
              Beranda
            </Link>{' '}
            › <span>Pustaka Digital</span>
          </div>
          <h1 className="font-serif text-[30px] font-semibold tracking-tight sm:text-[40px]">
            Pustaka Digital &amp; Manuskrip Nusantara
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-parchment-50/80">
            Akses pembaca naskah resolusi tinggi berdampingan dengan transkripsi Arab/Pegon,
            transliterasi Latin, dan catatan tahqiq filologis.
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-[1320px] px-5 py-9">
        <PustakaCatalogClient items={MANUSCRIPTS} />
      </main>
    </>
  );
}
