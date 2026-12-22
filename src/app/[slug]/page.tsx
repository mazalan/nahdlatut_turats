import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Render } from '@puckeditor/core';
import { SocialShareBar } from '@/components/features/SocialShareBar';
import { getPublicPageBySlug } from '@/lib/dal/cms';
import { isValidPuckData, turatsPuckConfig } from '@/lib/puck/config';
import { sanitizeRichText } from '@/lib/sanitize';
import { buildBreadcrumbJsonLd, serializeJsonLd } from '@/lib/seo';
import { isReservedSlug } from '@/lib/validators/cms';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  if (isReservedSlug(slug)) {
    return { title: 'Halaman Tidak Ditemukan' };
  }

  const page = await getPublicPageBySlug(slug);
  if (!page) {
    return { title: 'Halaman Tidak Ditemukan' };
  }

  return {
    title: page.seoTitle ?? page.title,
    description: page.seoDescription ?? `${page.title} — Nahdlatut Turats`,
    alternates: { canonical: page.canonicalUrl ?? `/${page.slug}` },
    robots: page.noIndex ? { index: false, follow: false } : undefined,
    openGraph: {
      type: 'website',
      title: page.seoTitle ?? page.title,
      description: page.seoDescription ?? `${page.title} — Nahdlatut Turats`,
    },
  };
}

export default async function StaticCmsPage({ params }: PageProps) {
  const { slug } = await params;
  if (isReservedSlug(slug)) {
    notFound();
  }

  const page = await getPublicPageBySlug(slug);
  if (!page) {
    notFound();
  }

  const safeHtml = sanitizeRichText(page.bodyHtml);
  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: page.title, path: `/${page.slug}` },
  ]);

  if (page.editorMode === 'visual' && isValidPuckData(page.bodyJson)) {
    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumb) }}
        />
        <main className="min-h-[60vh]">
          <Render config={turatsPuckConfig} data={page.bodyJson} />
          <div className="mx-auto max-w-[1120px] px-5 pb-10">
            <SocialShareBar
              path={`/${page.slug}`}
              title={page.title}
              summary={page.seoDescription ?? undefined}
              variant="card"
              label="Bagikan Laman Ini"
            />
          </div>
        </main>
      </>
    );
  }

  const containerClass =
    page.template === 'legal'
      ? 'mx-auto max-w-[820px] px-5 py-10'
      : page.template === 'landing'
        ? 'mx-auto max-w-[1120px] px-5 py-10'
        : 'mx-auto max-w-[920px] px-5 py-10';

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumb) }}
      />

      <section className="hero-pattern border-b-2 border-gold-500/45 py-11 text-parchment-50">
        <div className={page.template === 'landing' ? 'mx-auto max-w-[1120px] px-5' : 'mx-auto max-w-[920px] px-5'}>
          <div className="mb-2 text-xs text-parchment-50/75">
            <Link href="/" className="hover:text-gold-300">
              Beranda
            </Link>{' '}
            › <span>{page.title}</span>
          </div>
          <h1 className="font-serif text-[30px] font-semibold tracking-tight sm:text-[40px]">
            {page.title}
          </h1>
          <p className="mt-2 text-xs text-parchment-50/75">
            Diperbarui {new Date(page.updatedAt).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </p>
        </div>
      </section>

      <main className={containerClass}>
        <article className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-10">
          <div className="cms-prose" dangerouslySetInnerHTML={{ __html: safeHtml }} />
          <div className="mt-8 border-t border-line pt-6">
            <SocialShareBar
              path={`/${page.slug}`}
              title={page.title}
              summary={page.seoDescription ?? undefined}
              variant="card"
              label="Bagikan Laman Ini"
            />
          </div>
        </article>
      </main>
    </>
  );
}
