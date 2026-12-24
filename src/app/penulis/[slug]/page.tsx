import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  BadgeCheck,
  BookOpen,
  Building2,
  Clock,
  ExternalLink,
  Globe,
  GraduationCap,
  Layers,
  Sparkles,
} from 'lucide-react';
import { AuthorArticlesClient } from '@/components/features/AuthorArticlesClient';
import { getPublicAuthorProfile } from '@/lib/dal/authors';
import { buildBreadcrumbJsonLd, serializeJsonLd } from '@/lib/seo';

export const dynamicParams = true;
export const dynamic = 'force-dynamic';

interface AuthorPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: AuthorPageProps): Promise<Metadata> {
  const { slug } = await params;
  const author = await getPublicAuthorProfile(slug);
  if (!author) {
    return { title: 'Profil Penulis Tidak Ditemukan' };
  }
  return {
    title: `${author.name} — Profil Penulis & Kontributor`,
    description: author.bio.slice(0, 160),
    alternates: { canonical: `/penulis/${author.slug}` },
    openGraph: {
      type: 'profile',
      title: `${author.name} · Nahdlatut Turats`,
      description: author.bio.slice(0, 160),
      images: [{ url: author.portraitUrl }],
    },
  };
}

export default async function AuthorProfilePage({ params }: AuthorPageProps) {
  const { slug } = await params;
  const author = await getPublicAuthorProfile(slug);
  if (!author) {
    notFound();
  }

  const personLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: author.name,
    jobTitle: author.titleRole,
    description: author.bio,
    image: author.portraitUrl,
    affiliation: author.institution
      ? { '@type': 'Organization', name: author.institution }
      : undefined,
    url: `https://nahdlatutturats.id/penulis/${author.slug}`,
    sameAs: Object.values(author.socialLinks).filter(
      (v): v is string => typeof v === 'string' && v.startsWith('http'),
    ),
  };

  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Wacana', path: '/wacana' },
    { name: author.name, path: `/penulis/${author.slug}` },
  ]);

  const socialEntries = [
    { key: 'website', label: 'Situs Web', url: author.socialLinks.website },
    { key: 'scholar', label: 'Google Scholar', url: author.socialLinks.scholar },
    { key: 'orcid', label: 'ORCID', url: author.socialLinks.orcid },
    { key: 'twitter', label: 'X / Twitter', url: author.socialLinks.twitter },
    { key: 'instagram', label: 'Instagram', url: author.socialLinks.instagram },
    { key: 'youtube', label: 'YouTube', url: author.socialLinks.youtube },
  ].filter((item): item is { key: string; label: string; url: string } =>
    Boolean(item.url && (item.url.startsWith('https://') || item.url.startsWith('http://'))),
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd([personLd, breadcrumbLd]) }}
      />

      {/* Editorial Author Hero Dossier */}
      <section className="hero-pattern relative overflow-hidden border-b-2 border-gold-500/45 py-12 text-parchment-50 sm:py-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-gold-500/12 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-emerald-400/10 blur-3xl"
        />

        <div className="relative mx-auto max-w-[1160px] px-5">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/wacana"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-xs font-medium text-parchment-50/90 backdrop-blur-xs transition hover:border-gold-400/60 hover:bg-white/14"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Wacana
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/40 bg-gold-500/15 px-3 py-1 text-[11px] font-semibold text-gold-300">
              <Sparkles className="h-3.5 w-3.5" />
              {author.joinedLabel}
            </span>
          </div>

          <div className="grid items-center gap-7 lg:grid-cols-[auto_1fr]">
            {/* Portrait Frame */}
            <div className="relative mx-auto lg:mx-0">
              <div className="relative h-32 w-32 overflow-hidden rounded-3xl border-2 border-gold-400/80 bg-emerald-950/60 p-1 shadow-xl sm:h-40 sm:w-40">
                <div className="relative h-full w-full overflow-hidden rounded-[20px]">
                  <Image
                    src={author.portraitUrl}
                    alt={author.name}
                    fill
                    priority
                    sizes="160px"
                    className="object-cover object-top"
                  />
                </div>
              </div>
              {author.isVerified ? (
                <span
                  title="Penulis Terverifikasi Nahdlatut Turats"
                  className="absolute -right-2 -bottom-2 inline-flex h-9 w-9 items-center justify-center rounded-full border-2 border-emerald-950 bg-gold-400 text-emerald-950 shadow-md"
                >
                  <BadgeCheck className="h-5 w-5" />
                </span>
              ) : null}
            </div>

            {/* Identity & Bio */}
            <div className="text-center lg:text-left">
              <div className="flex flex-wrap items-center justify-center gap-2 lg:justify-start">
                <h1 className="font-serif text-3xl font-semibold tracking-tight text-parchment-50 sm:text-4xl">
                  {author.name}
                </h1>
                {author.isVerified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200 ring-1 ring-emerald-400/35">
                    <BadgeCheck className="h-3.5 w-3.5 text-gold-300" />
                    Pentashih / Penulis Terverifikasi
                  </span>
                ) : null}
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-parchment-50/85 sm:text-sm lg:justify-start">
                <span className="inline-flex items-center gap-1.5">
                  <GraduationCap className="h-4 w-4 text-gold-300" />
                  {author.titleRole}
                </span>
                {author.institution ? (
                  <span className="inline-flex items-center gap-1.5 text-parchment-50/75">
                    <Building2 className="h-4 w-4 text-gold-300/80" />
                    {author.institution}
                  </span>
                ) : null}
              </div>

              <p className="mt-4 max-w-3xl text-sm leading-relaxed text-parchment-50/85 sm:text-[15px]">
                {author.bio}
              </p>

              {/* Expertise Pills */}
              {author.expertise.length > 0 ? (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2 lg:justify-start">
                  {author.expertise.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full border border-white/15 bg-white/8 px-3 py-1 text-[11.5px] font-medium text-parchment-50/95"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              ) : null}

              {/* Social & Academic Links */}
              {socialEntries.length > 0 ? (
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2 lg:justify-start">
                  {socialEntries.map((item) => (
                    <a
                      key={item.key}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-gold-400/35 bg-black/20 px-3 py-1.5 text-xs font-medium text-gold-200 transition hover:border-gold-300 hover:bg-gold-500/20"
                    >
                      <Globe className="h-3.5 w-3.5" />
                      {item.label}
                      <ExternalLink className="h-3 w-3 opacity-70" />
                    </a>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          {/* Author Contribution Stats Strip */}
          <div className="mt-8 grid grid-cols-3 gap-3 rounded-2xl border border-white/12 bg-black/20 p-4 backdrop-blur-xs sm:gap-5 sm:p-5">
            <div className="flex items-center gap-3">
              <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-500/20 text-gold-300 sm:flex">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <div className="font-serif text-xl font-bold tabular-nums text-parchment-50 sm:text-2xl">
                  {author.stats.articleCount}
                </div>
                <div className="text-[11px] text-parchment-50/75">Wacana Terbit</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-500/20 text-gold-300 sm:flex">
                <Layers className="h-5 w-5" />
              </div>
              <div>
                <div className="font-serif text-xl font-bold tabular-nums text-parchment-50 sm:text-2xl">
                  {author.stats.categoriesCount}
                </div>
                <div className="text-[11px] text-parchment-50/75">Rubrik Kajian</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-500/20 text-gold-300 sm:flex">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <div className="font-serif text-xl font-bold tabular-nums text-parchment-50 sm:text-2xl">
                  {author.stats.totalReadMinutes} mnt
                </div>
                <div className="text-[11px] text-parchment-50/75">Total Kedalaman Baca</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="mx-auto max-w-[1160px] px-5 py-10">
        <AuthorArticlesClient authorName={author.name} articles={author.articles} />
      </main>
    </>
  );
}
