import type { Metadata } from 'next';
import Link from 'next/link';
import type { StoreProduct } from '@/lib/data/store-data';
import { getPublicStoreProducts } from '@/lib/dal/public-modules';
import { formatRupiah } from '@/lib/format';
import { buildBreadcrumbJsonLd, serializeJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Turats Store — Edisi Kritis, Kitab & Faksimili',
  description:
    'Edisi kritis, transliterasi, replika manuskrip kuno, dan buku kajian sejarah ulama Nusantara.',
  alternates: { canonical: '/store' },
};

const COVER_STYLES: Readonly<Record<StoreProduct['theme'], string>> = {
  green: 'from-[#13503e] to-[#092b21] border-gold-400 text-gold-300',
  brown: 'from-[#6b3c22] to-[#3f2112] border-[#d9b468] text-[#f4e4bc]',
  cream: 'from-[#fcf8ee] to-[#e7d9bc] border-gold-500 text-emerald-950',
  navy: 'from-[#1d3557] to-[#101e33] border-gold-400 text-[#f0dfb3]',
};

export default async function StorePage() {
  const productList = await getPublicStoreProducts();
  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Store', path: '/store' },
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
            › <span>Turats Store</span>
          </div>
          <h1 className="font-serif text-[30px] font-semibold tracking-tight sm:text-[40px]">
            Toko Turats Nusantara: Khazanah dalam Lembaran
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-parchment-50/80">
            Edisi kritis hasil tahqiq, faksimili manuskrip, dan kitab rujukan ulama Nusantara.
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-[1320px] px-5 py-9">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {productList.map((product) => (
            <Link
              key={product.slug}
              href={`/store/${product.slug}`}
              className="flex flex-col rounded-2xl border border-line bg-surface p-5 shadow-sm transition hover:border-gold-400 hover:shadow-md"
            >
              <div
                className={`mb-4 flex h-36 flex-col items-center justify-center rounded-lg border bg-gradient-to-br p-4 text-center shadow-md ${COVER_STYLES[product.theme]}`}
              >
                <span lang="ar" dir="rtl" className="font-arab text-xl">
                  {product.arabicTitle}
                </span>
                <small className="mt-1 text-[9px] tracking-wider uppercase opacity-85">
                  {product.subtitle}
                </small>
              </div>
              <span className="w-fit rounded-full bg-accent-gold-soft px-2.5 py-0.5 text-[10.5px] font-bold text-accent-gold">
                {product.badge}
              </span>
              <h2 className="font-serif mt-2 text-lg leading-snug font-semibold text-fg">
                {product.title}
              </h2>
              <p className="mt-1 text-xs text-fg-muted">{product.author}</p>
              <div className="mt-auto flex items-center justify-between pt-4">
                <strong className="text-sm font-bold text-brand">
                  {formatRupiah(product.basePrice)}
                </strong>
                <span className="text-xs font-bold text-brand">Detail →</span>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </>
  );
}
