import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CopyCitationButton, ReadingProgressBar } from '@/components/features/ReadingActions';
import { getPublicPostBySlug } from '@/lib/dal/cms';
import { WACANA_ARTICLES } from '@/lib/data/seed-content';
import { sanitizeRichText } from '@/lib/sanitize';
import { buildArticleJsonLd, buildBreadcrumbJsonLd } from '@/lib/seo';

export const dynamicParams = true;
export const revalidate = 120;

interface PageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams(): { slug: string }[] {
  return WACANA_ARTICLES.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await getPublicPostBySlug(slug);
  if (!article) {
    return { title: 'Artikel Tidak Ditemukan' };
  }
  return {
    title: article.seoTitle ?? article.title,
    description: article.seoDescription ?? article.excerpt,
    alternates: { canonical: article.canonicalUrl ?? `/wacana/${article.slug}` },
    openGraph: {
      type: 'article',
      title: article.seoTitle ?? article.title,
      description: article.seoDescription ?? article.excerpt,
      publishedTime: article.publishedAt,
      images: [{ url: article.imagePath }],
    },
  };
}

export default async function WacanaDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const article = await getPublicPostBySlug(slug);
  if (!article) {
    notFound();
  }

  const citation = `${article.authorName} (${article.publishedAt.slice(0, 4)}). ${article.title}. Nahdlatut Turats.`;
  const articleLd = buildArticleJsonLd({
    slug: article.slug,
    title: article.title,
    excerpt: article.excerpt,
    authorName: article.authorName,
    publishedAt: article.publishedAt,
    imagePath: article.imagePath,
  });
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Wacana', path: '/wacana' },
    { name: article.title, path: `/wacana/${article.slug}` },
  ]);

  const fallback = article.fallbackArticle;
  const safeBodyHtml = article.bodyHtml ? sanitizeRichText(article.bodyHtml) : null;

  return (
    <>
      <ReadingProgressBar />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([articleLd, breadcrumbLd]) }}
      />

      <section className="hero-pattern border-b-2 border-gold-500/45 py-11 text-parchment-50">
        <div className="mx-auto max-w-[920px] px-5">
          <div className="mb-3 text-xs text-parchment-50/75">
            <Link href="/" className="hover:text-gold-300">
              Beranda
            </Link>{' '}
            ›{' '}
            <Link href="/wacana" className="hover:text-gold-300">
              Wacana
            </Link>{' '}
            › <span>{article.categoryLabel}</span>
          </div>
          <span className="inline-block rounded-full bg-gold-soft px-3 py-1 text-[11px] font-bold text-[#8a5a10]">
            {article.categoryLabel}
            {fallback?.rating ? ` · ${fallback.rating}` : ''}
          </span>
          <h1 className="font-serif mt-3 text-[28px] leading-tight font-semibold sm:text-[38px]">
            {article.title}
          </h1>
          <p className="mt-3 text-sm text-parchment-50/80">
            Oleh <strong className="text-parchment-50">{article.authorName}</strong> ·{' '}
            {article.publishedLabel} · {article.readMinutes} menit baca
          </p>
        </div>
      </section>

      <main className="mx-auto grid max-w-[1320px] gap-6 px-5 py-9 lg:grid-cols-[1fr_300px]">
        <article className="rounded-2xl border border-parchment-300 bg-parchment-50 p-6 shadow-sm sm:p-9">
          <Image
            src={article.imagePath}
            alt={article.title}
            width={960}
            height={540}
            priority
            className="mb-6 h-[240px] w-full rounded-xl object-cover sm:h-[320px]"
          />

          <p className="text-[16px] leading-[1.85] text-ink-900">{article.excerpt}</p>

          {safeBodyHtml ? (
            <div className="cms-prose mt-6" dangerouslySetInnerHTML={{ __html: safeBodyHtml }} />
          ) : fallback ? (
            <>
              <blockquote
                lang="ar"
                dir="rtl"
                className="font-arab my-6 rounded-xl border-r-4 border-gold-500 bg-parchment-100 px-6 py-5 text-right text-2xl text-emerald-950"
              >
                {fallback.arabicQuote}
                <p
                  lang="id"
                  dir="ltr"
                  className="font-sans mt-2 text-left text-xs leading-relaxed text-ink-500"
                >
                  “{fallback.arabicQuoteTranslation}”
                </p>
              </blockquote>

              {fallback.sections.map((section) => (
                <section key={section.id} id={section.id} className="mt-7">
                  <h2 className="font-serif text-2xl font-semibold text-emerald-950">
                    {section.heading}
                  </h2>
                  {section.paragraphs.map((p) => (
                    <p
                      key={p.slice(0, 24)}
                      className="mt-3 text-[15.5px] leading-[1.85] text-ink-700"
                    >
                      {p}
                    </p>
                  ))}
                </section>
              ))}
            </>
          ) : null}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gold-400 bg-parchment-100 p-4">
            <p className="text-xs text-ink-700">
              <strong>Sitasi:</strong> {citation}
            </p>
            <CopyCitationButton citation={citation} />
          </div>
        </article>

        <aside className="flex flex-col gap-5">
          {fallback && fallback.sections.length > 0 ? (
            <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-5">
              <h3 className="font-serif mb-3 text-lg font-semibold text-emerald-950">
                Daftar Isi
              </h3>
              <ul className="space-y-2 text-xs text-ink-700">
                {fallback.sections.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="block border-b border-dashed border-parchment-200 pb-2 hover:font-semibold hover:text-emerald-900"
                    >
                      {section.heading}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex items-center gap-3 rounded-2xl border border-parchment-300 bg-parchment-50 p-5">
            <Image
              src={article.authorPortrait}
              alt={article.authorName}
              width={64}
              height={64}
              className="h-14 w-14 rounded-full border border-gold-400 object-cover object-top"
            />
            <div>
              <strong className="block text-sm text-emerald-950">{article.authorName}</strong>
              <span className="text-[11.5px] text-ink-500">{article.authorRole}</span>
            </div>
          </div>
        </aside>
      </main>
    </>
  );
}
