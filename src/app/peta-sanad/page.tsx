import type { Metadata } from 'next';
import Link from 'next/link';
import { PetaSanadClient } from '@/components/features/PetaSanadClient';
import { SANAD_HUBS } from '@/lib/data/seed-content';
import { buildBreadcrumbJsonLd } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Peta Interaktif Ulama & Jaringan Sanad Nusantara',
  description:
    'Menelusuri simpul keilmuan Islam yang menghubungkan Haramain dan pesantren bersejarah di seluruh Nusantara.',
  alternates: { canonical: '/peta-sanad' },
};

export default function PetaSanadPage() {
  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Peta Sanad', path: '/peta-sanad' },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }}
      />
      <section className="hero-pattern border-b-2 border-gold-500/45 py-11 text-parchment-50">
        <div className="mx-auto max-w-[1320px] px-5">
          <div className="mb-2 text-xs text-parchment-50/75">
            <Link href="/" className="hover:text-gold-300">
              Beranda
            </Link>{' '}
            › <span>Peta Sanad Nusantara</span>
          </div>
          <h1 className="font-serif text-[30px] font-semibold tracking-tight sm:text-[40px]">
            Peta Interaktif Ulama &amp; Jaringan Sanad Nusantara
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-parchment-50/80">
            Visualisasi simpul keilmuan Islam dari Makkah al-Mukarramah ke Aceh, Banten, Semarang,
            Jombang, dan Martapura.
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-[1320px] px-5 py-9">
        <PetaSanadClient hubs={SANAD_HUBS} />
      </main>
    </>
  );
}
