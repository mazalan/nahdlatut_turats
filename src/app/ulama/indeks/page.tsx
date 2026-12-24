import type { Metadata } from 'next';
import Link from 'next/link';
import { UlamaIndexClient } from '@/components/features/UlamaIndexClient';
import { getPublicUlamaIndex } from '@/lib/dal/ulama';
import { buildBreadcrumbJsonLd, serializeJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Indeks Lengkap Ulama & Karya Nusantara',
  description:
    'Indeks alfabetis Latin (A–Z) dan Arab (أ–ي), pengelompokan per wilayah, abad, bidang ilmu, serta daftar karya kitab ulama Nusantara.',
  alternates: { canonical: '/ulama/indeks' },
};

export default async function UlamaIndexPage() {
  const payload = await getPublicUlamaIndex();
  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Direktori Ulama', path: '/ulama' },
    { name: 'Indeks Lengkap', path: '/ulama/indeks' },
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
            ›{' '}
            <Link href="/ulama" className="hover:text-gold-300">
              Direktori Ulama
            </Link>{' '}
            › <span>Indeks Lengkap</span>
          </div>
          <h1 className="font-serif text-[30px] font-semibold tracking-tight sm:text-[40px]">
            Indeks Lengkap Ulama &amp; Karya Nusantara
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-parchment-50/80">
            Penelusuran cepat berdasarkan abjad Latin (A–Z), abjad Arab (أ–ي), provinsi, abad,
            disiplin ilmu, dan daftar kitab karya para ulama.
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-[1320px] px-5 py-9">
        <UlamaIndexClient payload={payload} />
      </main>
    </>
  );
}
