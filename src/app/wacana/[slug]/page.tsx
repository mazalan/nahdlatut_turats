import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowUpRight, BadgeCheck, BookOpen, Star } from 'lucide-react';
import { MobileArticleBar } from '@/components/features/MobileArticleBar';
import { CopyCitationButton, ReadingProgressBar } from '@/components/features/ReadingActions';
import { SocialShareBar } from '@/components/features/SocialShareBar';
import { StickyArticleToc } from '@/components/features/StickyArticleToc';
import { getPublicPostBySlug } from '@/lib/dal/cms';
import { WACANA_ARTICLES } from '@/lib/data/seed-content';
import { extractAndInjectHeadings, slugifyAuthorName, type TocHeading } from '@/lib/editorial/toc';
import { sanitizeRichText } from '@/lib/sanitize';
import { buildArticleJsonLd, buildBreadcrumbJsonLd, serializeJsonLd } from '@/lib/seo';

export const dynamicParams = true;
export const dynamic = 'force-dynamic';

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

  const authorSlug = article.authorSlug || slugifyAuthorName(article.authorName);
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
  const sanitizedHtml = article.bodyHtml ? sanitizeRichText(article.bodyHtml) : null;
  const extracted = sanitizedHtml ? extractAndInjectHeadings(sanitizedHtml) : null;

  const tocHeadings: TocHeading[] = extracted?.headings.length
    ? extracted.headings
    : (fallback?.sections ?? []).map((sec) => ({
        id: sec.id,
        text: sec.heading,
        level: 2 as const,
      }));

  const reviewMeta = article.meta;
  const hasReviewBox =
    article.postFormat === 'resensi' &&
    Boolean(reviewMeta?.bookTitle || reviewMeta?.publisher || reviewMeta?.rating);

  return (
    <>
      <ReadingProgressBar />
      <MobileArticleBar
        title={article.title}
        excerpt={article.excerpt}
        citation={citation}
        headings={tocHeadings}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd([articleLd, breadcrumbLd]) }}
      />

      <section className="hero-pattern border-b-2 border-gold-500/45 py-7 text-parchment-50 sm:py-11">
        <div className="mx-auto max-w-[960px] px-4 sm:px-5">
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
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-block rounded-full bg-gold-soft px-3 py-1 text-[11px] font-bold text-[#8a5a10]">
              {article.categoryLabel}
              {fallback?.rating ? ` · ${fallback.rating}` : ''}
            </span>
            {article.secondaryCategories?.map((catName) => (
              <span
                key={catName}
                className="inline-block rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-parchment-50/90"
              >
                {catName}
              </span>
            ))}
          </div>
          <h1 className="font-serif mt-3 text-[28px] leading-tight font-semibold sm:text-[38px]">
            {article.title}
          </h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-parchment-50/85">
            <Link
              href={`/penulis/${authorSlug}`}
              className="group inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 py-1 pr-3 pl-1 transition hover:border-gold-400/60 hover:bg-white/15"
            >
              <Image
                src={article.authorPortrait}
                alt={article.authorName}
                width={26}
                height={26}
                className="h-6 w-6 rounded-full object-cover object-top"
              />
              <strong className="text-parchment-50 group-hover:text-gold-300">
                {article.authorName}
              </strong>
              {article.authorVerified ? (
                <BadgeCheck className="h-3.5 w-3.5 text-gold-300" />
              ) : null}
            </Link>
            <span className="text-parchment-50/60">·</span>
            <span>{article.publishedLabel}</span>
            <span className="text-parchment-50/60">·</span>
            <span>{article.readMinutes} menit baca</span>
          </div>
        </div>
      </section>

      <main className="mx-auto grid max-w-[1320px] items-start gap-5 px-3 py-5 sm:gap-7 sm:px-5 sm:py-9 lg:grid-cols-[minmax(0,1fr)_310px]">
        <article className="min-w-0 rounded-2xl border border-line bg-surface p-4 shadow-sm sm:p-9">
          <div className="relative mb-6 h-[220px] w-full overflow-hidden rounded-xl bg-surface-soft sm:h-[360px]">
            <Image
              src={article.imagePath}
              alt={article.title}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 900px"
              className="object-cover"
            />
          </div>

          <p className="text-[16.5px] leading-[1.85] font-medium text-fg">{article.excerpt}</p>

          <div className="mt-5">
            <SocialShareBar
              path={`/wacana/${article.slug}`}
              title={article.title}
              summary={article.excerpt}
              variant="inline"
              label="Bagikan:"
            />
          </div>

          {/* Resensi Kitab Infobox (Structured Post Format) */}
          {hasReviewBox && reviewMeta ? (
            <div className="my-6 rounded-2xl border border-gold-400/70 bg-surface-soft p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-accent-gold uppercase">
                  <BookOpen className="h-4 w-4" />
                  Identitas Kitab Resensi
                </span>
                {typeof reviewMeta.rating === 'number' && reviewMeta.rating > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-gold-soft px-2.5 py-0.5 text-xs font-bold text-[#8a5a10]">
                    <Star className="h-3.5 w-3.5 fill-current" />
                    {reviewMeta.rating.toFixed(1)} / 5.0
                  </span>
                ) : null}
              </div>
              <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                {reviewMeta.bookTitle ? (
                  <div>
                    <dt className="text-fg-muted">Judul Kitab</dt>
                    <dd className="font-semibold text-fg">{reviewMeta.bookTitle}</dd>
                  </div>
                ) : null}
                {reviewMeta.bookAuthor ? (
                  <div>
                    <dt className="text-fg-muted">Pengarang / Muallif</dt>
                    <dd className="font-semibold text-fg">{reviewMeta.bookAuthor}</dd>
                  </div>
                ) : null}
                {reviewMeta.publisher ? (
                  <div>
                    <dt className="text-fg-muted">Penerbit / Cetakan</dt>
                    <dd className="font-semibold text-fg">{reviewMeta.publisher}</dd>
                  </div>
                ) : null}
                {reviewMeta.isbn || reviewMeta.pageCount ? (
                  <div>
                    <dt className="text-fg-muted">Spesifikasi</dt>
                    <dd className="font-semibold text-fg">
                      {[
                        reviewMeta.pageCount ? `${reviewMeta.pageCount} halaman` : null,
                        reviewMeta.isbn ? `ISBN ${reviewMeta.isbn}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </dd>
                  </div>
                ) : null}
              </dl>
              {reviewMeta.bookSlug ? (
                <div className="mt-3 pt-2">
                  <Link
                    href={`/kitab/${reviewMeta.bookSlug}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-1.5 text-xs font-semibold text-brand-fg hover:brightness-110"
                  >
                    Buka Kitab di Maktabah <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ) : null}
            </div>
          ) : null}

          {extracted ? (
            <div
              className="cms-prose mt-6"
              dangerouslySetInnerHTML={{ __html: extracted.html }}
            />
          ) : fallback ? (
            <>
              <blockquote
                lang="ar"
                dir="rtl"
                className="font-arab my-6 rounded-xl border-r-4 border-accent-gold bg-surface-soft px-5 py-4 text-right text-xl text-fg sm:px-6 sm:py-5 sm:text-2xl"
              >
                {fallback.arabicQuote}
                <p
                  lang="id"
                  dir="ltr"
                  className="font-sans mt-2 text-left text-xs leading-relaxed text-fg-muted"
                >
                  “{fallback.arabicQuoteTranslation}”
                </p>
              </blockquote>

              {fallback.sections.map((section) => (
                <section key={section.id} id={section.id} className="mt-7 scroll-mt-24">
                  <h2 className="font-serif text-2xl font-semibold text-fg">{section.heading}</h2>
                  {section.paragraphs.map((p) => (
                    <p
                      key={p.slice(0, 24)}
                      className="mt-3 text-[15.5px] leading-[1.85] text-fg-secondary"
                    >
                      {p}
                    </p>
                  ))}
                </section>
              ))}
            </>
          ) : null}

          <div className="mt-8 space-y-4">
            <SocialShareBar
              path={`/wacana/${article.slug}`}
              title={article.title}
              summary={article.excerpt}
              variant="card"
              label="Bagikan Artikel Ini"
            />
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gold-400/70 bg-surface-soft p-4">
              <p className="text-xs text-fg-secondary">
                <strong className="text-fg">Sitasi:</strong> {citation}
              </p>
              <CopyCitationButton citation={citation} />
            </div>
          </div>
        </article>

        {/* Sticky Sidebar: TOC + Clickable Author Dossier Card */}
        <aside className="flex flex-col gap-5 lg:sticky lg:top-24 lg:self-start">
          <StickyArticleToc headings={tocHeadings} readMinutes={article.readMinutes} />

          <Link
            href={`/penulis/${authorSlug}`}
            className="group block rounded-2xl border border-line bg-surface p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-gold-400/80 hover:shadow-md"
          >
            <div className="flex items-center gap-3.5">
              <div className="relative shrink-0">
                <Image
                  src={article.authorPortrait}
                  alt={article.authorName}
                  width={64}
                  height={64}
                  className="h-14 w-14 rounded-full border-2 border-gold-400/80 object-cover object-top"
                />
                {article.authorVerified ? (
                  <span className="absolute -right-0.5 -bottom-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-brand text-gold-300 ring-2 ring-surface">
                    <BadgeCheck className="h-3.5 w-3.5" />
                  </span>
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-bold tracking-wider text-accent-gold uppercase">
                  Profil Penulis
                </span>
                <strong className="block truncate text-sm font-semibold text-fg transition-colors group-hover:text-brand">
                  {article.authorName}
                </strong>
                <span className="block truncate text-[11.5px] text-fg-muted">
                  {article.authorRole}
                </span>
              </div>
            </div>
            {article.authorBio ? (
              <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-fg-secondary">
                {article.authorBio}
              </p>
            ) : null}
            <div className="mt-3.5 flex items-center justify-between border-t border-dashed border-line pt-3 text-xs font-semibold text-brand">
              <span>Lihat profil &amp; karya lainnya</span>
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
          </Link>
        </aside>
      </main>
    </>
  );
}
