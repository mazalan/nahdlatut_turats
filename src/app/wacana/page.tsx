import { Suspense } from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { WacanaFilterClient } from '@/components/features/WacanaFilterClient';
import { getPublicWacanaArticles } from '@/lib/dal/cms';
import { getSiteSettings } from '@/lib/dal/settings';
import { buildBreadcrumbJsonLd, serializeJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Wacana, Berita & Resensi Kitab Nusantara',
  description:
    'Kajian filologi, laporan konservasi manuskrip, resensi kitab klasik, dan kajian sanad ulama Nusantara.',
  alternates: { canonical: '/wacana' },
};

export default async function WacanaPage() {
  const [articles, siteSettings] = await Promise.all([
    getPublicWacanaArticles(),
    getSiteSettings(),
  ]);
  const wSettings = siteSettings.wacana;
  const featured = articles.find((a) => a.featured) ?? articles[0];
  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Wacana', path: '/wacana' },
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
            › <span>Wacana &amp; Khazanah</span>
          </div>
          <h1 className="font-serif text-[30px] font-semibold tracking-tight sm:text-[40px]">
            {wSettings.heroTitle}
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-parchment-50/80">
            {wSettings.heroDescription}
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-[1320px] px-5 py-9">
        {wSettings.showFeaturedHero && featured ? (
          <article className="group mb-8 grid overflow-hidden rounded-2xl border border-gold-400/70 bg-surface shadow-sm lg:grid-cols-2">
            <div className="flex flex-col justify-center gap-3 p-7 lg:p-9">
              <span className="w-fit rounded-full bg-accent-gold-soft px-3 py-1 text-[11px] font-bold text-accent-gold">
                Sorotan Utama · {featured.categoryLabel}
              </span>
              <h2 className="font-serif text-2xl leading-snug font-semibold text-fg sm:text-[28px]">
                {featured.title}
              </h2>
              <p className="text-sm leading-relaxed text-fg-muted">{featured.excerpt}</p>
              <p className="text-xs text-fg-muted">
                Oleh <strong className="text-fg">{featured.authorName}</strong> ·{' '}
                {featured.publishedLabel} · {featured.readMinutes} mnt baca
              </p>
              <div className="pt-1">
                <Link
                  href={`/wacana/${featured.slug}`}
                  className="inline-flex h-10 items-center rounded-full bg-brand px-5 text-xs font-semibold text-brand-fg transition hover:bg-brand-hover"
                >
                  Baca Selengkapnya →
                </Link>
              </div>
            </div>
            <div className="relative min-h-[240px] overflow-hidden bg-emerald-950">
              <Image
                src={featured.imagePath}
                alt={featured.title}
                width={900}
                height={600}
                priority
                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              />
            </div>
          </article>
        ) : null}

        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-surface-soft" />}>
          <WacanaFilterClient articles={articles} settings={wSettings} />
        </Suspense>
      </main>
    </>
  );
}
