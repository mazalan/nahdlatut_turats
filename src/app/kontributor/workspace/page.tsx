import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Workspace Kontributor',
  robots: { index: false, follow: false },
};

export default function ContributorWorkspacePage() {
  return (
    <>
      <section className="hero-pattern border-b-2 border-gold-500/45 py-10 text-parchment-50">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-4 px-5">
          <div>
            <p className="text-xs text-parchment-50/75">Portal Kontributor Terverifikasi</p>
            <h1 className="font-serif text-[28px] font-semibold sm:text-[36px]">
              Assalamu’alaikum, Ust. Muhammad Hamdan
            </h1>
          </div>
          <Link
            href="/pustaka/siraj-ath-thalibin"
            className="inline-flex h-10 items-center rounded-full bg-gold-400 px-5 text-xs font-bold text-emerald-950"
          >
            Buka Manuscript Viewer
          </Link>
        </div>
      </section>

      <main className="mx-auto max-w-[1320px] space-y-6 px-5 py-9">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { k: 'Naskah Terkirim', v: '14', s: '11 Diterima · 2 Review · 1 Draf' },
            { k: 'Halaman Transkripsi', v: '3,840', s: 'Total kontribusi aktif' },
            { k: 'Rating Kurator', v: '4.9 / 5', s: '5 Bintang Ketelitian' },
            { k: 'Target Bulan Ini', v: '84%', s: '92 / 110 halaman selesai' },
          ].map((stat) => (
            <div
              key={stat.k}
              className="rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm"
            >
              <p className="text-[11px] font-bold tracking-wider text-gold-600 uppercase">
                {stat.k}
              </p>
              <strong className="font-serif mt-1 block text-3xl text-emerald-900">{stat.v}</strong>
              <span className="text-xs text-ink-500">{stat.s}</span>
            </div>
          ))}
        </div>

        <section className="rounded-2xl border border-parchment-300 bg-parchment-50 p-6 shadow-sm">
          <h2 className="font-serif mb-4 text-xl font-semibold text-emerald-950">
            Progres Naskah &amp; Artikel Saya
          </h2>
          <div className="space-y-3 text-xs">
            {[
              {
                t: 'Syarah Fathul Mu’in (Salinan Pegon Tuban Abad 19)',
                m: '124 halaman · Terakhir update 2 hari lalu',
                b: 'Sedang Ditinjau',
              },
              {
                t: 'Artikel: Sanad Keilmuan Syaikh Nawawi al-Bantani',
                m: 'Dibaca 4.250 kali · 18 komentar',
                b: 'Terbit di Wacana',
              },
              {
                t: 'Risalah Tauhid Kiai Sholeh Darat (Semarang)',
                m: 'Kode Arsip NT-MNS-0512',
                b: 'Terarsip',
              },
            ].map((row) => (
              <div
                key={row.t}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-parchment-300 bg-parchment-100 p-4"
              >
                <div>
                  <strong className="block text-sm text-emerald-950">{row.t}</strong>
                  <span className="text-ink-500">{row.m}</span>
                </div>
                <span className="rounded-full bg-emerald-soft px-3 py-1 font-bold text-[#0e5138]">
                  {row.b}
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}
