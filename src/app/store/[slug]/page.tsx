import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ProductDetailClient } from '@/components/features/ProductDetailClient';
import { getProductBySlug, STORE_PRODUCTS } from '@/lib/data/store-data';
import { buildBreadcrumbJsonLd, buildProductJsonLd, serializeJsonLd } from '@/lib/seo';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams(): { slug: string }[] {
  return STORE_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) return { title: 'Produk Tidak Ditemukan' };
  return {
    title: `${product.title} — Turats Store`,
    description: product.description,
    alternates: { canonical: `/store/${product.slug}` },
  };
}

export default async function ProductDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) notFound();

  const productLd = buildProductJsonLd({
    slug: product.slug,
    name: product.title,
    description: product.description,
    price: product.basePrice,
    inStock: product.inStock,
  });
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Store', path: '/store' },
    { name: product.title, path: `/store/${product.slug}` },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd([productLd, breadcrumbLd]) }}
      />
      <main className="mx-auto max-w-[1320px] px-5 py-9">
        <div className="mb-5 text-xs text-fg-muted">
          <Link href="/" className="hover:text-brand">
            Beranda
          </Link>{' '}
          ›{' '}
          <Link href="/store" className="hover:text-brand">
            Store
          </Link>{' '}
          › <span className="font-semibold text-brand">{product.title}</span>
        </div>

        <div className="grid items-start gap-7 lg:grid-cols-2">
          <div className="flex min-h-[320px] items-center justify-center rounded-2xl border border-gold-400/70 bg-emerald-950 p-8 sm:p-10">
            <div className="flex h-72 w-56 flex-col items-center justify-center rounded-lg border border-gold-400 bg-gradient-to-br from-[#13503e] to-[#092b21] p-6 text-center text-gold-300 shadow-2xl">
              <span lang="ar" dir="rtl" className="font-arab text-3xl leading-relaxed">
                {product.arabicTitle}
              </span>
              <small className="mt-3 text-[10px] tracking-widest uppercase opacity-85">
                {product.subtitle}
              </small>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-line bg-surface p-6 shadow-sm sm:p-7">
            <span className="inline-block rounded-full bg-accent-gold-soft px-3 py-0.5 text-[11px] font-bold text-accent-gold">
              {product.badge} · {product.category}
            </span>
            <h1 className="font-serif text-2xl font-semibold text-fg sm:text-3xl">
              {product.title}
            </h1>
            <p className="text-xs text-fg-muted">
              Pengarang: <strong className="text-fg">{product.author}</strong> · {product.pages}
            </p>
            <p className="text-sm leading-relaxed text-fg-secondary">{product.description}</p>
            <ProductDetailClient product={product} />
          </div>
        </div>
      </main>
    </>
  );
}
