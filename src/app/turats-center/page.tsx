import type { Metadata } from 'next';
import Link from 'next/link';
import { buildBreadcrumbJsonLd } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Turats Center — Pelestarian & Konservasi Manuskrip',
  description:
    'Laboratorium restorasi fisik, pusat digitalisasi resolusi tinggi, workshop filologi, dan hibah riset manuskrip Nusantara.',
  alternates: { canonical: '/turats-center' },
};

const PROGRAMS = [
  {
    badge: 'Konservasi',
    title: 'Laboratorium Restorasi Fisik',
    desc: 'Penanganan kertas rapuh, deasidifikasi, penjilidan ulang, dan preservasi naskah pesantren.',
  },
  {
    badge: 'Digitalisasi',
    title: 'Pencitraan Resolusi Tinggi',
    desc: 'Alih media standar arsip nasional, metadata kodikologi, dan penyimpanan terenkripsi.',
  },
  {
    badge: 'Edukasi',
    title: 'Pelatihan & Workshop Filologi',
    desc: 'Kursus membaca aksara Pegon/Jawi, kritik teks, dan restorasi mandiri bagi santri & akademisi.',
  },
  {
    badge: 'Riset',
    title: 'Pusat Penelitian & Hibah',
    desc: 'Pendanaan riset, penerbitan edisi kritis, beasiswa peneliti turats, dan jurnal ilmiah.',
  },
] as const;

const STEPS = [
  { n: '1', t: 'Laporan & Identifikasi', d: 'Pesantren / pemilik naskah' },
  { n: '2', t: 'Kunjungan Kurator', d: 'Asesmen kondisi fisik' },
  { n: '3', t: 'Restorasi Lab', d: 'Konservasi kertas & jilid' },
  { n: '4', t: 'Digitalisasi & Metadata', d: 'Katalogisasi kodikologi' },
  { n: '5', t: 'Publikasi Digital', d: 'Salinan gratis bagi pemilik' },
] as const;

export default function TuratsCenterPage() {
  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Turats Center', path: '/turats-center' },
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
            › <span>Turats Center</span>
          </div>
          <h1 className="font-serif text-[30px] font-semibold tracking-tight sm:text-[40px]">
            Turats Center: Pusat Pelestarian, Kajian &amp; Konservasi
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-parchment-50/80">
            Fasilitas riset, laboratorium restorasi fisik, digitalisasi resolusi tinggi, dan
            pelatihan filologi untuk pesantren serta peneliti.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/agenda"
              className="inline-flex h-10 items-center rounded-full bg-gradient-to-b from-[#d5b263] to-[#b78936] px-5 text-xs font-bold text-[#10281f]"
            >
              Lihat Jadwal Pelatihan →
            </Link>
            <Link
              href="/kontributor/daftar"
              className="inline-flex h-10 items-center rounded-full border border-gold-400/65 px-5 text-xs font-semibold text-parchment-50 hover:bg-white/10"
            >
              Daftar Kontributor
            </Link>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-[1320px] space-y-10 px-5 py-9">
        <section>
          <p className="text-xs font-bold tracking-wider text-gold-600 uppercase">
            Program Unggulan
          </p>
          <h2 className="font-serif mt-1 mb-5 text-2xl font-semibold text-emerald-950">
            Layanan &amp; Program Utama
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PROGRAMS.map((p) => (
              <article
                key={p.title}
                className="rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm"
              >
                <span className="inline-block rounded-full bg-gold-soft px-2.5 py-0.5 text-[10.5px] font-bold text-[#8a5a10]">
                  {p.badge}
                </span>
                <h3 className="font-serif mt-2.5 text-lg font-semibold text-emerald-950">
                  {p.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-500">{p.desc}</p>
              </article>
            ))}
          </div>
        </section>

        <section>
          <p className="text-xs font-bold tracking-wider text-gold-600 uppercase">
            Standar Operasional
          </p>
          <h2 className="font-serif mt-1 mb-5 text-2xl font-semibold text-emerald-950">
            Alur Khidmah Penyelamatan Naskah
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map((s) => (
              <div
                key={s.n}
                className="rounded-2xl border border-parchment-300 bg-parchment-50 p-5 text-center shadow-sm"
              >
                <span className="mx-auto mb-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-emerald-900 text-xs font-bold text-gold-300">
                  {s.n}
                </span>
                <strong className="block text-sm text-emerald-950">{s.t}</strong>
                <small className="text-[11px] text-ink-500">{s.d}</small>
              </div>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}
