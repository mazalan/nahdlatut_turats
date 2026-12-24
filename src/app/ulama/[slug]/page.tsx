import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BookOpen, Building2, Calendar, MapPin, ScrollText } from 'lucide-react';
import { getPublicUlamaBySlug } from '@/lib/dal/public-modules';
import { ULAMA_PROFILES } from '@/lib/data/seed-content';
import { sanitizeRichText } from '@/lib/sanitize';
import { buildBreadcrumbJsonLd, buildPersonJsonLd, serializeJsonLd } from '@/lib/seo';

export const dynamicParams = true;
export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams(): { slug: string }[] {
  return ULAMA_PROFILES.map((u) => ({ slug: u.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const ulama = await getPublicUlamaBySlug(slug);
  if (!ulama) {
    return { title: 'Tokoh Tidak Ditemukan' };
  }
  return {
    title: `${ulama.fullName} — Biografi & Jaringan Sanad`,
    description: ulama.summary,
    alternates: { canonical: `/ulama/${ulama.slug}` },
    openGraph: {
      type: 'profile',
      title: ulama.fullName,
      description: ulama.summary,
      images: [{ url: ulama.portrait }],
    },
  };
}

export default async function UlamaDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const ulama = await getPublicUlamaBySlug(slug);
  if (!ulama) {
    notFound();
  }

  const safeBioHtml = ulama.bioHtml ? sanitizeRichText(ulama.bioHtml) : null;

  const personLd = buildPersonJsonLd({
    slug: ulama.slug,
    name: ulama.fullName,
    alternateName: ulama.arabicName,
    description: ulama.summary,
    birthYear: ulama.birthYear,
    deathYear: ulama.deathYear,
    imagePath: ulama.portrait,
  });
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Direktori Ulama', path: '/ulama' },
    { name: ulama.fullName, path: `/ulama/${ulama.slug}` },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd([personLd, breadcrumbLd]) }}
      />

      <section className="hero-pattern border-b-2 border-gold-500/45 py-11 text-parchment-50">
        <div className="mx-auto max-w-[1320px] px-5">
          <div className="mb-4 text-xs text-parchment-50/75">
            <Link href="/" className="hover:text-gold-300">
              Beranda
            </Link>{' '}
            ›{' '}
            <Link href="/ulama" className="hover:text-gold-300">
              Direktori Ulama
            </Link>{' '}
            › <span>{ulama.fullName}</span>
          </div>
          <div className="grid items-center gap-7 sm:grid-cols-[170px_1fr]">
            <Image
              src={ulama.portrait}
              alt={ulama.fullName}
              width={200}
              height={240}
              priority
              className="mx-auto h-[200px] w-[170px] rounded-2xl border-2 border-gold-400 object-cover object-top shadow-lg sm:mx-0"
            />
            <div className="text-center sm:text-left">
              <p lang="ar" dir="rtl" className="font-arab text-2xl text-gold-300">
                {ulama.arabicName}
              </p>
              <h1 className="font-serif mt-1 text-[30px] font-semibold sm:text-[40px]">
                {ulama.fullName}
              </h1>
              <p className="mt-1.5 text-sm text-parchment-50/85">
                {ulama.yearsLabel} · {ulama.district}, {ulama.regency}, {ulama.province} ·{' '}
                {ulama.epithet}
              </p>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-parchment-50/80">
                {ulama.summary}
              </p>
              {ulama.fields.length > 0 ? (
                <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
                  {ulama.fields.map((field) => (
                    <span
                      key={field}
                      className="rounded-full border border-gold-400/40 bg-gold-500/15 px-3 py-0.5 text-[11px] font-semibold text-gold-200"
                    >
                      {field}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto grid max-w-[1320px] items-start gap-6 px-5 py-9 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-6">
          {/* Card Biografi & Kiprah Keilmuan */}
          <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm sm:p-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-line pb-4">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-accent-gold uppercase">
                  <ScrollText className="h-3.5 w-3.5" />
                  Biografi &amp; Kiprah Keilmuan
                </p>
                <h2 className="font-serif mt-1 text-2xl font-semibold text-fg">
                  Riwayat Hidup {ulama.fullName}
                </h2>
              </div>
              <span className="rounded-full bg-brand-soft px-3 py-1 text-[11px] font-semibold text-brand">
                {ulama.epithet}
              </span>
            </div>

            {/* Structured Quick Biography Facts */}
            <dl className="mb-5 grid gap-3 rounded-xl border border-line bg-surface-soft p-4 text-xs sm:grid-cols-3">
              <div className="flex items-start gap-2.5">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-accent-gold" />
                <div>
                  <dt className="text-fg-muted">Masa Hayat</dt>
                  <dd className="font-semibold text-fg">{ulama.yearsLabel}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-gold" />
                <div>
                  <dt className="text-fg-muted">Wilayah / Asal</dt>
                  <dd className="font-semibold text-fg">
                    {[ulama.district, ulama.regency, ulama.province]
                      .filter((v) => v && v !== '—')
                      .join(', ')}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-gold" />
                <div>
                  <dt className="text-fg-muted">Afiliasi / Pesantren</dt>
                  <dd className="font-semibold text-fg">{ulama.pesantren}</dd>
                </div>
              </div>
            </dl>

            {safeBioHtml ? (
              <div
                className="cms-prose text-[15.5px] leading-[1.85]"
                dangerouslySetInnerHTML={{ __html: safeBioHtml }}
              />
            ) : (
              <p className="text-[15.5px] leading-[1.85] text-fg-secondary">{ulama.summary}</p>
            )}
          </section>

          {/* Jaringan Sanad */}
          {ulama.teachers.length > 0 || ulama.students.length > 0 ? (
            <section className="rounded-2xl border border-gold-400/70 bg-surface p-5 shadow-sm sm:p-6">
              <p className="text-xs font-bold tracking-wider text-accent-gold uppercase">
                Genealogi Guru &amp; Murid
              </p>
              <h2 className="font-serif mt-1 mb-5 text-2xl font-semibold text-fg">
                Jaringan Sanad Keilmuan
              </h2>

              {ulama.teachers.length > 0 ? (
                <>
                  <div className="flex flex-wrap justify-center gap-3">
                    {ulama.teachers.map((t) => (
                      <div
                        key={t.name}
                        className="min-w-[140px] rounded-xl border border-line bg-surface-soft px-4 py-2.5 text-center text-xs"
                      >
                        <strong className="block text-fg">{t.name}</strong>
                        <span className="text-[11px] text-fg-muted">{t.origin}</span>
                      </div>
                    ))}
                  </div>
                  <div className="my-3 text-center text-xs font-bold text-accent-gold">
                    ↓ Transmisi Sanad Keilmuan ↓
                  </div>
                </>
              ) : null}

              <div className="flex justify-center">
                <div className="rounded-xl border border-gold-400 bg-brand px-6 py-3.5 text-center text-brand-fg">
                  <strong className="block text-sm">{ulama.fullName}</strong>
                  <span className="text-[11px] opacity-85">
                    {ulama.pesantren} ({ulama.yearsLabel})
                  </span>
                </div>
              </div>

              {ulama.students.length > 0 ? (
                <>
                  <div className="my-3 text-center text-xs font-bold text-accent-gold">
                    ↓ Murid Utama &amp; Penerus ↓
                  </div>
                  <div className="flex flex-wrap justify-center gap-3">
                    {ulama.students.map((s) => (
                      <div
                        key={s.name}
                        className="min-w-[140px] rounded-xl border border-line bg-surface-soft px-4 py-2.5 text-center text-xs"
                      >
                        <strong className="block text-fg">{s.name}</strong>
                        <span className="text-[11px] text-fg-muted">{s.origin}</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : null}
            </section>
          ) : null}

          {/* Works */}
          {ulama.works.length > 0 ? (
            <section>
              <h2 className="font-serif mb-4 flex items-center gap-2 text-2xl font-semibold text-fg">
                <BookOpen className="h-5 w-5 text-accent-gold" />
                Karya Kitab &amp; Manuskrip Unggulan
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {ulama.works.map((w) => (
                  <article
                    key={w.title}
                    className="rounded-2xl border border-line bg-surface p-5 shadow-sm transition-colors hover:border-gold-400/75"
                  >
                    <span className="inline-block rounded-full bg-accent-gold-soft px-2.5 py-0.5 text-[10.5px] font-bold text-accent-gold">
                      {w.tag}
                    </span>
                    <h3 className="font-serif mt-2.5 text-lg font-semibold text-fg">{w.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-fg-muted">{w.note}</p>
                  </article>
                ))}
              </div>
            </section>
          ) : null}
        </div>

        <aside className="flex flex-col gap-5 lg:sticky lg:top-24">
          {ulama.timeline.length > 0 ? (
            <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
              <h3 className="font-serif mb-4 text-lg font-semibold text-fg">Garis Waktu Hayat</h3>
              <ol className="space-y-4 border-l-2 border-gold-400/70 pl-4">
                {ulama.timeline.map((item) => (
                  <li key={item.year} className="relative text-xs leading-relaxed text-fg-secondary">
                    <span className="absolute top-1 -left-[22px] h-2.5 w-2.5 rounded-full border-2 border-surface bg-gold-500" />
                    <strong className="block text-fg">{item.year}</strong>
                    {item.event}
                  </li>
                ))}
              </ol>
            </div>
          ) : null}

          <div className="rounded-2xl border border-line bg-surface-soft p-5 text-xs">
            <h3 className="font-serif text-base font-semibold text-fg">
              Telusuri Khazanah Terkait
            </h3>
            <p className="mt-1 text-fg-muted">
              Jelajahi direktori ulama lainnya berdasarkan wilayah atau indeks alfabetis Arab/Latin.
            </p>
            <div className="mt-3 flex flex-col gap-2">
              <Link
                href="/ulama/indeks"
                className="inline-flex h-9 items-center justify-center rounded-xl bg-brand px-4 font-semibold text-brand-fg hover:bg-brand-hover"
              >
                Indeks Ulama A–Z / أ–ي
              </Link>
              <Link
                href="/peta-sanad"
                className="inline-flex h-9 items-center justify-center rounded-xl border border-line bg-surface px-4 font-semibold text-fg hover:border-gold-400"
              >
                Peta Sanad Nusantara
              </Link>
            </div>
          </div>
        </aside>
      </main>
    </>
  );
}
