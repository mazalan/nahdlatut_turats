import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getUlamaBySlug, ULAMA_PROFILES } from '@/lib/data/seed-content';
import { buildBreadcrumbJsonLd, buildPersonJsonLd } from '@/lib/seo';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams(): { slug: string }[] {
  return ULAMA_PROFILES.map((u) => ({ slug: u.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const ulama = getUlamaBySlug(slug);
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
  const ulama = getUlamaBySlug(slug);
  if (!ulama) {
    notFound();
  }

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
        dangerouslySetInnerHTML={{ __html: JSON.stringify([personLd, breadcrumbLd]) }}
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
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto grid max-w-[1320px] gap-6 px-5 py-9 lg:grid-cols-[1fr_300px]">
        <div className="flex flex-col gap-6">
          <section className="rounded-2xl border border-gold-400 bg-parchment-50 p-6 shadow-sm">
            <p className="text-xs font-bold tracking-wider text-gold-600 uppercase">
              Genealogi Guru &amp; Murid
            </p>
            <h2 className="font-serif mt-1 mb-5 text-2xl font-semibold text-emerald-950">
              Jaringan Sanad Keilmuan
            </h2>

            <div className="flex flex-wrap justify-center gap-3">
              {ulama.teachers.map((t) => (
                <div
                  key={t.name}
                  className="min-w-[155px] rounded-xl border border-parchment-300 bg-parchment-100 px-4 py-2.5 text-center text-xs"
                >
                  <strong className="block text-emerald-950">{t.name}</strong>
                  <span className="text-[11px] text-ink-500">{t.origin}</span>
                </div>
              ))}
            </div>
            <div className="my-3 text-center text-xs font-bold text-gold-600">
              ↓ Transmisi Sanad Keilmuan ↓
            </div>
            <div className="flex justify-center">
              <div className="rounded-xl border border-gold-400 bg-emerald-900 px-6 py-3.5 text-center text-parchment-50">
                <strong className="block text-sm">{ulama.fullName}</strong>
                <span className="text-[11px] text-parchment-50/80">
                  {ulama.pesantren} ({ulama.yearsLabel})
                </span>
              </div>
            </div>
            <div className="my-3 text-center text-xs font-bold text-gold-600">
              ↓ Murid Utama &amp; Penerus ↓
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              {ulama.students.map((s) => (
                <div
                  key={s.name}
                  className="min-w-[150px] rounded-xl border border-parchment-300 bg-parchment-100 px-4 py-2.5 text-center text-xs"
                >
                  <strong className="block text-emerald-950">{s.name}</strong>
                  <span className="text-[11px] text-ink-500">{s.origin}</span>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="font-serif mb-4 text-2xl font-semibold text-emerald-950">
              Karya Kitab &amp; Manuskrip Unggulan
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {ulama.works.map((w) => (
                <article
                  key={w.title}
                  className="rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm"
                >
                  <span className="inline-block rounded-full bg-gold-soft px-2.5 py-0.5 text-[10.5px] font-bold text-[#8a5a10]">
                    {w.tag}
                  </span>
                  <h3 className="font-serif mt-2.5 text-lg font-semibold text-emerald-950">
                    {w.title}
                  </h3>
                  <p className="mt-1 text-xs text-ink-500">{w.note}</p>
                </article>
              ))}
            </div>
          </section>
        </div>

        <aside className="rounded-2xl border border-parchment-300 bg-parchment-50 p-5">
          <h3 className="font-serif mb-4 text-lg font-semibold text-emerald-950">
            Garis Waktu Hayat
          </h3>
          <ol className="space-y-4 border-l-2 border-gold-400 pl-4">
            {ulama.timeline.map((item) => (
              <li key={item.year} className="relative text-xs leading-relaxed text-ink-700">
                <span className="absolute top-1 -left-[22px] h-2.5 w-2.5 rounded-full border-2 border-parchment-50 bg-gold-500" />
                <strong className="block text-emerald-950">{item.year}</strong>
                {item.event}
              </li>
            ))}
          </ol>
        </aside>
      </main>
    </>
  );
}
