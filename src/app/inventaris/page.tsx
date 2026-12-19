import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { MANUSCRIPTS } from '@/lib/data/turats-data';
import { buildBreadcrumbJsonLd } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Inventarisasi & Kodikologi Manuskrip Nusantara',
  description:
    'Katalog registrasi fisik manuskrip Nusantara lengkap dengan kode inventaris, bahan kertas, watermark, tinta, kolofon, dan status konservasi.',
  alternates: { canonical: '/inventaris' },
};

export default function InventarisPage() {
  const spotlight = MANUSCRIPTS[0];
  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Inventarisasi', path: '/inventaris' },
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
            › <span>Inventarisasi Turats</span>
          </div>
          <h1 className="font-serif text-[30px] font-semibold tracking-tight sm:text-[40px]">
            Inventarisasi &amp; Kodikologi Manuskrip Nusantara
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-parchment-50/80">
            Sistem dokumentasi fisik, identifikasi bahan kertas, watermark, kolofon, dan registrasi
            nasional naskah kuno pesantren.
          </p>
        </div>
      </section>

      <main className="mx-auto grid max-w-[1320px] gap-6 px-5 py-9 lg:grid-cols-[1fr_320px]">
        <section className="rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm">
          <h2 className="font-serif mb-4 text-xl font-semibold text-emerald-950">
            Daftar Registrasi Nasional Turats
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-parchment-300 bg-parchment-100 text-ink-700">
                  <th className="p-3 font-bold">Kode</th>
                  <th className="p-3 font-bold">Judul Naskah</th>
                  <th className="p-3 font-bold">Koleksi</th>
                  <th className="p-3 font-bold">Aksara</th>
                  <th className="p-3 font-bold">Status</th>
                  <th className="p-3 font-bold" />
                </tr>
              </thead>
              <tbody>
                {MANUSCRIPTS.map((m) => (
                  <tr key={m.inventoryCode} className="border-b border-parchment-200">
                    <td className="p-3 font-bold whitespace-nowrap text-emerald-950">
                      {m.inventoryCode}
                    </td>
                    <td className="p-3 font-medium text-ink-900">{m.title}</td>
                    <td className="p-3 text-ink-500">{m.collectionOwner}</td>
                    <td className="p-3 text-ink-700">{m.scriptLabel}</td>
                    <td className="p-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[10.5px] font-bold whitespace-nowrap ${
                          m.status === 'digital'
                            ? 'bg-emerald-soft text-[#0e5138]'
                            : 'bg-gold-soft text-[#8a5a10]'
                        }`}
                      >
                        {m.statusLabel}
                      </span>
                    </td>
                    <td className="p-3">
                      <Link
                        href={`/pustaka/${m.slug}`}
                        className="font-bold text-emerald-900 hover:underline"
                      >
                        Lihat →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {spotlight ? (
          <aside className="rounded-2xl border border-gold-400 bg-parchment-50 p-5 shadow-sm">
            <p className="text-[11px] font-bold tracking-wider text-gold-600 uppercase">
              Sorotan Kodikologi
            </p>
            <h3 className="font-serif mt-1 mb-3 text-xl font-semibold text-emerald-950">
              {spotlight.inventoryCode}
            </h3>
            <Image
              src={spotlight.coverImage}
              alt={spotlight.title}
              width={600}
              height={360}
              className="mb-4 h-36 w-full rounded-xl object-cover"
            />
            <dl className="space-y-2 text-xs text-ink-700">
              <div>
                <dt className="font-bold text-emerald-950">Kolofon</dt>
                <dd>{spotlight.colophon}</dd>
              </div>
              <div>
                <dt className="font-bold text-emerald-950">Ukuran Fisik</dt>
                <dd>{spotlight.dimensions}</dd>
              </div>
              <div>
                <dt className="font-bold text-emerald-950">Tinta</dt>
                <dd>{spotlight.inkNotes}</dd>
              </div>
            </dl>
            <Link
              href={`/pustaka/${spotlight.slug}`}
              className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-full bg-emerald-900 text-xs font-semibold text-parchment-50 hover:bg-emerald-800"
            >
              Buka Scan Resolusi Tinggi
            </Link>
          </aside>
        ) : null}
      </main>
    </>
  );
}
