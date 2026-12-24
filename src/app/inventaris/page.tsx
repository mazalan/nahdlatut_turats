import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { getPublicManuscripts } from '@/lib/dal/public-modules';
import { buildBreadcrumbJsonLd, serializeJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Inventarisasi & Kodikologi Manuskrip Nusantara',
  description:
    'Katalog registrasi fisik manuskrip Nusantara lengkap dengan kode inventaris, bahan kertas, watermark, tinta, kolofon, dan status konservasi.',
  alternates: { canonical: '/inventaris' },
};

export default async function InventarisPage() {
  const manuscriptList = await getPublicManuscripts();
  const spotlight = manuscriptList[0];
  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Inventarisasi', path: '/inventaris' },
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
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
          <h2 className="font-serif mb-4 text-xl font-semibold text-fg">
            Daftar Registrasi Nasional Turats
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-soft text-fg-muted">
                  <th className="p-3 font-bold">Kode</th>
                  <th className="p-3 font-bold">Judul Naskah</th>
                  <th className="p-3 font-bold">Koleksi</th>
                  <th className="p-3 font-bold">Aksara</th>
                  <th className="p-3 font-bold">Status</th>
                  <th className="p-3 font-bold" />
                </tr>
              </thead>
              <tbody>
                {manuscriptList.map((m) => (
                  <tr key={m.inventoryCode} className="border-b border-line">
                    <td className="p-3 font-bold whitespace-nowrap text-brand">
                      {m.inventoryCode}
                    </td>
                    <td className="p-3 font-medium text-fg">{m.title}</td>
                    <td className="p-3 text-fg-muted">{m.collectionOwner}</td>
                    <td className="p-3 text-fg-secondary">{m.scriptLabel}</td>
                    <td className="p-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[10.5px] font-bold whitespace-nowrap ${
                          m.status === 'digital'
                            ? 'bg-brand-soft text-brand'
                            : 'bg-accent-gold-soft text-accent-gold'
                        }`}
                      >
                        {m.statusLabel}
                      </span>
                    </td>
                    <td className="p-3">
                      <Link
                        href={`/pustaka/${m.slug}`}
                        className="font-bold text-brand hover:underline"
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
          <aside className="rounded-2xl border border-gold-400/70 bg-surface p-5 shadow-sm">
            <p className="text-[11px] font-bold tracking-wider text-accent-gold uppercase">
              Sorotan Kodikologi
            </p>
            <h3 className="font-serif mt-1 mb-3 text-xl font-semibold text-fg">
              {spotlight.inventoryCode}
            </h3>
            <Image
              src={spotlight.coverImage}
              alt={spotlight.title}
              width={600}
              height={360}
              className="mb-4 h-36 w-full rounded-xl object-cover"
            />
            <dl className="space-y-2 text-xs text-fg-secondary">
              <div>
                <dt className="font-bold text-fg">Kolofon</dt>
                <dd>{spotlight.colophon}</dd>
              </div>
              <div>
                <dt className="font-bold text-fg">Ukuran Fisik</dt>
                <dd>{spotlight.dimensions}</dd>
              </div>
              <div>
                <dt className="font-bold text-fg">Tinta</dt>
                <dd>{spotlight.inkNotes}</dd>
              </div>
            </dl>
            <Link
              href={`/pustaka/${spotlight.slug}`}
              className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-full bg-brand text-xs font-semibold text-brand-fg hover:bg-brand-hover"
            >
              Buka Scan Resolusi Tinggi
            </Link>
          </aside>
        ) : null}
      </main>
    </>
  );
}
