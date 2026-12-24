import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOpen, Layers3, Sparkles } from 'lucide-react';
import { KitabNusantaraClient } from '@/components/features/maktabah/KitabNusantaraClient';
import { queryMaktabahBooks } from '@/lib/maktabah/reader-service';
import { buildBreadcrumbJsonLd, serializeJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Kitab Nusantara — Khazanah Ulama & Digitalisasi Lokal',
  description:
    'Koleksi khusus kitab karya ulama Nusantara dan hasil digitalisasi naskah dalam kategori Kitab Nusantara.',
  alternates: { canonical: '/kitab-nusantara' },
};

export default async function KitabNusantaraPage() {
  // Strictly category-driven (zero auto-tagging): only books explicitly assigned to category `kitab-nusantara` (`mcat-41`).
  const initialData = await queryMaktabahBooks({
    categoryId: 'mcat-41',
    page: 1,
    limit: 24,
  });

  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Kitab Nusantara', path: '/kitab-nusantara' },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumb) }}
      />

      <section className="hero-pattern border-b-2 border-gold-500/45 py-12 text-parchment-50 sm:py-14">
        <div className="mx-auto max-w-[1360px] px-5">
          <div className="mb-3 flex items-center gap-2 text-xs text-parchment-50/75">
            <Link href="/" className="hover:text-gold-300">
              Beranda
            </Link>
            <span>›</span>
            <span>Kitab Nusantara</span>
          </div>

          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <p
                lang="ar"
                dir="rtl"
                className="font-arab mb-1.5 w-fit text-xl text-gold-300 sm:text-2xl"
              >
                خِزَانَةُ التُّرَاثِ الْإِنْدُونِيسِيِّ
              </p>
              <h1 className="font-serif text-[32px] font-semibold leading-tight tracking-tight sm:text-[44px]">
                Kitab Nusantara &amp; Digitalisasi Naskah
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-parchment-50/82">
                Ruang khusus untuk kitab yang dikurasi ke dalam kategori{' '}
                <strong className="text-gold-300">Kitab Nusantara</strong> — baik karya monumental
                ulama pesantren maupun hasil digitalisasi langsung dari Studio Digitalisasi Nahdlatut
                Turats.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5 text-xs">
              <div className="flex items-center gap-2 rounded-2xl border border-gold-400/35 bg-emerald-950/55 px-4 py-2.5">
                <BookOpen className="h-4 w-4 text-gold-300" />
                <div>
                  <p className="font-mono text-base font-bold text-gold-300">
                    {initialData.total.toLocaleString('id-ID')}
                  </p>
                  <p className="text-[10.5px] text-parchment-50/75">Kitab Terkurasi</p>
                </div>
              </div>
              <Link
                href="/kitab"
                className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/8 px-4 py-2.5 font-semibold text-parchment-50 transition hover:bg-white/15"
              >
                <Layers3 className="h-4 w-4 text-gold-300" />
                Semua Maktabah
              </Link>
              <Link
                href="/peta-sanad"
                className="inline-flex items-center gap-2 rounded-2xl border border-gold-400/45 bg-gold-500/15 px-4 py-2.5 font-semibold text-gold-200 transition hover:bg-gold-500/25"
              >
                <Sparkles className="h-4 w-4" />
                Peta Sanad
              </Link>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-[1360px] px-5 py-9">
        <KitabNusantaraClient initialData={initialData} />
      </main>
    </>
  );
}
