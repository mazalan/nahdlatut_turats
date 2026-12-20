import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Clock,
  Feather,
  MapPin,
  Search,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import {
  GoldRuleDraw,
  HeroFloatingBadge,
  HeroMotionReveal,
  HeroParallaxFrame,
  LiveStatCounter,
  SectionReveal,
} from '@/components/features/HomeMotion';
import {
  HomeCenturyTimeline,
  HomeExplorationBento,
  HomeGalleryLightbox,
} from '@/components/features/HomeShowcaseSections';
import { BookCover } from '@/components/features/maktabah/BookCover';
import { getHomePageData } from '@/lib/dal/home';
import { slugifyAuthorName } from '@/lib/editorial/toc';
import { buildCanonicalUrl, formatRupiah } from '@/lib/format';

export const revalidate = 120;

const DISCIPLINE_MARQUEE = [
  'Al-Qur’an & Tafsir',
  'Hadis & Syarahnya',
  'Fikih Syafi’iyah',
  'Ushul Fikih',
  'Akidah Ahlussunnah',
  'Tasawuf & Akhlak',
  'Manuskrip Pegon Jawa',
  'Aksara Melayu Jawi',
  'Sanad Haramain',
  'Nahwu & Sharaf',
  'Sirah & Tarikh Ulama',
  'Balaghah & Mantiq',
] as const;

const STORE_COVER_BG: Readonly<Record<'green' | 'brown' | 'cream' | 'navy', string>> = {
  green: 'from-[#124a38] to-[#08261d] text-parchment-50',
  brown: 'from-[#5e3d24] to-[#342012] text-parchment-50',
  cream: 'from-[#efe4ca] to-[#d9c496] text-[#281e10]',
  navy: 'from-[#1c3556] to-[#0d1c30] text-parchment-50',
};

export default async function HomePage() {
  const data = await getHomePageData();

  const stats = [
    { value: data.stats.manuscripts, suffix: '+', label: 'Manuskrip Terdata' },
    { value: data.stats.ulama, suffix: '+', label: 'Ulama Nusantara' },
    { value: data.stats.provinces, suffix: '', label: 'Provinsi Terinventarisasi' },
    { value: data.stats.books, suffix: '+', label: 'Kitab Digital Terbuka' },
  ] as const;

  const leadArticle = data.articles[0];
  const sideArticles = data.articles.slice(1, 4);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Nahdlatut Turats',
    url: buildCanonicalUrl('/'),
    description: 'Pusat Khazanah, Digitalisasi & Inventarisasi Manuskrip Ulama Nusantara.',
    logo: buildCanonicalUrl('/images/portrait-ulama-1.jpg'),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* 1. HERO EDITORIAL + SUBTLE PARALLAX MANUSCRIPT + QUICK SEARCH */}
      <section className="hero-pattern relative overflow-hidden pt-5 pb-20 text-parchment-50">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 right-0 h-96 w-96 rounded-full bg-gold-500/10 blur-3xl"
        />
        <div className="mx-auto max-w-[1320px] px-5">
          <div className="relative grid min-h-[470px] items-center gap-9 rounded-xl border border-gold-400/35 px-6 py-10 md:px-14 md:py-12 lg:grid-cols-[1.08fr_1.06fr]">
            <div className="pointer-events-none absolute inset-1.5 rounded-lg border border-gold-400/15" />

            <HeroMotionReveal className="relative z-10">
              <span className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-gold-400/40 bg-gold-500/12 px-3 py-1 text-[11px] font-semibold tracking-wider text-gold-300 uppercase">
                <Sparkles className="h-3.5 w-3.5" />
                Khazanah &amp; Digitalisasi Turats Nusantara
              </span>
              <h1 className="font-serif text-[32px] leading-[1.12] font-semibold tracking-tight sm:text-[44px] lg:text-[48px]">
                Menghubungkan Sanad,
                <br />
                Merawat Khazanah
                <br />
                Keilmuan Nusantara
              </h1>
              <p className="mt-5 max-w-[490px] text-[15px] leading-relaxed text-parchment-50/82">
                Portal digitalisasi, inventarisasi kodikologis, Maktabah ribuan kitab klasik, dan
                kajian turats karya para ulama Nusantara dari abad ke-16 hingga kontemporer.
              </p>

              {/* Inline Quick Kitab Search Form */}
              <form
                action="/kitab"
                method="GET"
                className="mt-6 flex max-w-[460px] items-center gap-2 rounded-full border border-gold-400/45 bg-emerald-950/65 p-1.5 pl-4 backdrop-blur-xs transition focus-within:border-gold-300"
              >
                <Search className="h-4 w-4 shrink-0 text-gold-300/80" />
                <input
                  type="search"
                  name="q"
                  placeholder="Cari judul kitab, Arab, atau pengarang…"
                  aria-label="Cari kitab di Maktabah"
                  className="w-full bg-transparent text-xs text-parchment-50 outline-none placeholder:text-parchment-50/55 sm:text-sm"
                />
                <button
                  type="submit"
                  className="h-9 shrink-0 cursor-pointer rounded-full bg-gradient-to-b from-[#d5b263] to-[#b78936] px-4 text-xs font-bold text-[#10281f] transition hover:brightness-110"
                >
                  Cari
                </button>
              </form>

              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href="/kitab"
                  className="inline-flex h-11 items-center rounded-full bg-gradient-to-b from-[#d5b263] to-[#b78936] px-6 text-[13.5px] font-bold text-[#10281f] shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl"
                >
                  Jelajahi Maktabah Kitab →
                </Link>
                <Link
                  href="/ulama"
                  className="inline-flex h-11 items-center rounded-full border border-gold-400/65 bg-emerald-900/40 px-6 text-[13.5px] font-semibold text-parchment-50 transition hover:bg-gold-400/15"
                >
                  Daftar Ulama Nusantara
                </Link>
              </div>
            </HeroMotionReveal>

            <div className="relative flex items-center justify-center">
              <HeroMotionReveal delay={0.14} className="w-full max-w-[560px]">
                <HeroParallaxFrame className="hero-mask relative w-full overflow-hidden rounded-2xl">
                  <Image
                    src="/images/hero-manuscript.jpg"
                    alt="Manuskrip iluminasi Nusantara terbuka dengan kaca pembesar"
                    width={1280}
                    height={720}
                    priority
                    className="h-[240px] w-full object-cover sm:h-[350px]"
                  />
                </HeroParallaxFrame>
              </HeroMotionReveal>

              <HeroFloatingBadge
                delay={0.28}
                drift={6}
                className="absolute top-2 right-6 hidden rounded-xl border border-gold-400/55 bg-emerald-950/88 px-3.5 py-2 backdrop-blur sm:block"
              >
                <strong className="block text-xs text-gold-300">Naskah Pegon</strong>
                <small className="text-[10.5px] text-parchment-50/80">
                  Abad 18 • Mushaf &amp; Syarah
                </small>
              </HeroFloatingBadge>

              <HeroFloatingBadge
                delay={0.4}
                drift={-5}
                className="absolute bottom-2 left-8 hidden rounded-xl border border-gold-400/55 bg-emerald-950/88 px-3.5 py-2 backdrop-blur sm:block"
              >
                <strong className="block text-xs text-gold-300">No. Inventaris: NT-10482</strong>
                <small className="text-[10.5px] text-parchment-50/80">
                  Status: Terarsip &amp; Digital
                </small>
              </HeroFloatingBadge>
            </div>
          </div>
        </div>
      </section>

      {/* 2. KPI COUNTER STRIP */}
      <div className="relative z-10 mx-auto -mt-10 mb-6 max-w-[1080px] px-5">
        <HeroMotionReveal delay={0.2}>
          <div className="grid grid-cols-2 gap-4 rounded-2xl border border-gold-400/70 bg-surface px-6 py-5 shadow-md md:grid-cols-4">
            {stats.map((stat) => (
              <div key={stat.label} className="text-center">
                <strong className="font-serif block text-[26px] font-semibold text-brand tabular-nums sm:text-[32px]">
                  <LiveStatCounter value={stat.value} suffix={stat.suffix} />
                </strong>
                <span className="mt-1 block text-xs font-medium text-fg-muted">{stat.label}</span>
              </div>
            ))}
          </div>
        </HeroMotionReveal>
      </div>

      {/* 3. INFINITE HERITAGE DISCIPLINES MARQUEE RIBBON */}
      <div className="nt-marquee-wrapper mb-12 overflow-hidden border-y border-line bg-surface-soft/70 py-3">
        <div className="nt-marquee-track flex items-center gap-8">
          {[...DISCIPLINE_MARQUEE, ...DISCIPLINE_MARQUEE].map((label, idx) => (
            <span
              key={`${label}-${idx}`}
              className="inline-flex shrink-0 items-center gap-3 text-xs font-semibold tracking-wider text-fg-secondary uppercase"
            >
              <span className="text-accent-gold">۞</span>
              {label}
            </span>
          ))}
        </div>
      </div>

      {/* 4. INTERACTIVE BENTO EXPLORATION HUB (WITH TAB FILTER) */}
      <HomeExplorationBento />

      {/* 5. DARK EMERALD BAND: MAKTABAH KITAB SHELF (LIVE DB) */}
      <section className="hero-pattern relative overflow-hidden border-y-2 border-gold-500/40 py-16 text-parchment-50">
        <div className="mx-auto max-w-[1320px] px-5">
          <SectionReveal className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold tracking-wider text-gold-300 uppercase">
                Maktabah Kitab Klasik &amp; Pesantren
              </p>
              <h2 className="font-serif mt-1 text-[26px] font-semibold sm:text-[34px]">
                Rak Kitab Pilihan dari {data.stats.books.toLocaleString('id-ID')}+ Korpus Digital
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm text-parchment-50/78">
                Nikmati nuansa membaca kertas putih modern dengan pemisahan Matan, Syarah, dan
                Hasyiyah, mode harakat/gundul, serta Fihris hierarkis RTL.
              </p>
            </div>
            <Link
              href="/kitab"
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-gold-400/60 bg-gold-500/15 px-5 text-xs font-bold text-gold-200 transition hover:bg-gold-400 hover:text-emerald-950"
            >
              Buka Seluruh Maktabah <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </SectionReveal>

          <div className="flex gap-5 overflow-x-auto pb-4 snap-x snap-mandatory">
            {data.featuredBooks.map((book) => (
              <Link
                key={book.slug}
                href={`/kitab/${book.slug}`}
                className="group w-[190px] shrink-0 snap-start transition-transform duration-300 hover:-translate-y-1.5 sm:w-[215px]"
              >
                <div className="overflow-hidden rounded-xl shadow-xl ring-1 ring-white/10 transition group-hover:ring-gold-400/70">
                  <BookCover
                    titleAr={book.titleAr}
                    titleLatin={book.titleLatin}
                    authorNameAr={book.authorNameAr}
                    authorNameLatin={book.authorNameAr}
                    categoryLabel={book.categoryName}
                    theme={book.coverTheme}
                    compact
                  />
                </div>
                <div className="mt-3 px-0.5">
                  <h3
                    lang="ar"
                    dir="rtl"
                    className="font-arab truncate text-right text-base font-bold text-parchment-50 group-hover:text-gold-300"
                  >
                    {book.titleAr}
                  </h3>
                  <p className="mt-0.5 truncate text-right text-[11px] text-parchment-50/70" dir="rtl">
                    {book.authorNameAr}
                  </p>
                  <div className="mt-1.5 flex items-center justify-between text-[10.5px] text-gold-300/85">
                    <span className="truncate">{book.categoryName}</span>
                    <span className="shrink-0 tabular-nums">{book.totalPages} hlm</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 6. MASONRY GALLERY & CONSERVATORY LIGHTBOX */}
      <HomeGalleryLightbox />

      {/* 7. INTERACTIVE CENTURY TIMELINE OF ULAMA NUSANTARA */}
      <HomeCenturyTimeline eras={data.timeline} />

      {/* 8. EDITORIAL MAGAZINE SPLIT: WACANA, RESENSI & BERITA (LIVE DB) */}
      <section className="mx-auto max-w-[1320px] px-5 py-16">
        <SectionReveal className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold tracking-wider text-accent-gold uppercase">
              Meja Redaksi &amp; Filologi
            </p>
            <h2 className="font-serif text-[26px] font-semibold text-fg sm:text-[34px]">
              Wacana, Resensi &amp; Kabar Turats
            </h2>
          </div>
          <Link
            href="/wacana"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-brand hover:text-accent-gold"
          >
            Arsip Semua Wacana <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </SectionReveal>

        <GoldRuleDraw className="mb-8 h-px w-full bg-gradient-to-r from-gold-400/80 via-line to-transparent" />

        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          {leadArticle ? (
            <SectionReveal>
              <Link
                href={`/wacana/${leadArticle.slug}`}
                className="group flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-sm transition hover:-translate-y-0.5 hover:border-gold-400/75 hover:shadow-md"
              >
                <div className="relative h-64 w-full overflow-hidden bg-surface-soft sm:h-80">
                  <Image
                    src={leadArticle.imagePath}
                    alt={leadArticle.title}
                    fill
                    sizes="(max-width: 1024px) 100vw, 55vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <span className="absolute top-4 left-4 rounded-full bg-brand/90 px-3 py-1 text-[11px] font-semibold text-parchment-50 backdrop-blur-xs">
                    {leadArticle.categoryLabel}
                  </span>
                </div>
                <div className="flex flex-1 flex-col justify-between p-6 sm:p-8">
                  <div>
                    <h3 className="font-serif text-2xl leading-snug font-semibold text-fg transition-colors group-hover:text-brand sm:text-[27px]">
                      {leadArticle.title}
                    </h3>
                    <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-fg-secondary">
                      {leadArticle.excerpt}
                    </p>
                  </div>
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-line pt-4 text-xs text-fg-muted">
                    <div className="flex items-center gap-2.5">
                      <Image
                        src={leadArticle.authorPortrait}
                        alt={leadArticle.authorName}
                        width={28}
                        height={28}
                        className="h-7 w-7 rounded-full border border-gold-400 object-cover object-top"
                      />
                      <span className="font-semibold text-fg">{leadArticle.authorName}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span>{leadArticle.publishedLabel}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {leadArticle.readMinutes} mnt
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            </SectionReveal>
          ) : null}

          <div className="flex flex-col gap-4">
            {sideArticles.map((art, idx) => (
              <SectionReveal key={art.slug} delay={idx * 0.06}>
                <div className="group flex gap-4 rounded-2xl border border-line bg-surface p-4 shadow-xs transition hover:border-gold-400/75 hover:shadow-md">
                  <Link
                    href={`/wacana/${art.slug}`}
                    className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-surface-soft sm:h-28 sm:w-32"
                  >
                    <Image
                      src={art.imagePath}
                      alt={art.title}
                      fill
                      sizes="140px"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <span className="inline-block rounded-full bg-gold-soft px-2 py-0.5 text-[10px] font-bold text-[#8a5a10]">
                        {art.categoryLabel}
                      </span>
                      <Link href={`/wacana/${art.slug}`}>
                        <h3 className="font-serif mt-1.5 line-clamp-2 text-base leading-snug font-semibold text-fg transition-colors group-hover:text-brand">
                          {art.title}
                        </h3>
                      </Link>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-fg-muted">
                      <Link
                        href={`/penulis/${slugifyAuthorName(art.authorName)}`}
                        className="font-medium text-fg-secondary hover:text-brand hover:underline"
                      >
                        {art.authorName}
                      </Link>
                      <span>·</span>
                      <span>{art.publishedLabel}</span>
                    </div>
                  </div>
                </div>
              </SectionReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 9. AGENDA & TURATS STORE DUO */}
      <section className="border-t border-line bg-surface-soft/70 py-16">
        <div className="mx-auto max-w-[1320px] space-y-16 px-5">
          {/* Agenda Spotlight */}
          <div>
            <SectionReveal className="mb-7 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold tracking-wider text-accent-gold uppercase">
                  Agenda &amp; Kegiatan
                </p>
                <h2 className="font-serif text-[26px] font-semibold text-fg sm:text-[32px]">
                  Workshop, Ngaji Manuskrip &amp; Festival
                </h2>
              </div>
              <Link
                href="/agenda"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-brand hover:text-accent-gold"
              >
                Lihat Semua Agenda <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </SectionReveal>

            <div className="grid gap-5 md:grid-cols-3">
              {data.events.map((ev, idx) => (
                <SectionReveal key={ev.slug} delay={idx * 0.06}>
                  <Link
                    href="/agenda"
                    className="group flex h-full flex-col justify-between rounded-2xl border border-line bg-surface p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-gold-400/75 hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[10.5px] font-bold tracking-wide text-brand uppercase">
                          {ev.type}
                        </span>
                        <CalendarDays className="h-4 w-4 text-accent-gold" />
                      </div>
                      <h3 className="font-serif mt-3 text-lg font-semibold leading-snug text-fg group-hover:text-brand">
                        {ev.title}
                      </h3>
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-fg-secondary">
                        {ev.description}
                      </p>
                    </div>
                    <div className="mt-4 space-y-1 border-t border-dashed border-line pt-3 text-[11.5px] text-fg-muted">
                      <p className="font-semibold text-fg">{ev.dateLabel}</p>
                      <p className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-accent-gold" />
                        {ev.location}
                      </p>
                    </div>
                  </Link>
                </SectionReveal>
              ))}
            </div>
          </div>

          {/* Turats Store Shelf */}
          <div>
            <SectionReveal className="mb-7 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold tracking-wider text-accent-gold uppercase">
                  Penerbitan &amp; Edisi Arsip
                </p>
                <h2 className="font-serif text-[26px] font-semibold text-fg sm:text-[32px]">
                  Turats Store — Edisi Kritis &amp; Faksimili
                </h2>
              </div>
              <Link
                href="/store"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-brand hover:text-accent-gold"
              >
                Kunjungi Store Lengkap <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </SectionReveal>

            <div className="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-5">
              {data.products.map((item, idx) => (
                <SectionReveal key={item.slug} delay={idx * 0.05}>
                  <Link
                    href={`/store/${item.slug}`}
                    className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-xs transition hover:-translate-y-1 hover:border-gold-400/75 hover:shadow-md"
                  >
                    <div
                      className={`relative flex aspect-[4/5] flex-col items-center justify-center bg-gradient-to-br p-5 text-center ${STORE_COVER_BG[item.theme]}`}
                    >
                      <span className="absolute top-3 left-3 rounded-full bg-gold-400 px-2 py-0.5 text-[10px] font-bold text-emerald-950">
                        {item.badge}
                      </span>
                      <p
                        lang="ar"
                        dir="rtl"
                        className="font-arab text-2xl leading-relaxed font-bold transition-transform duration-300 group-hover:scale-105"
                      >
                        {item.arabicTitle}
                      </p>
                      <span className="mt-2 h-px w-12 bg-current/35" />
                      <span className="mt-2 text-[11px] opacity-80">{item.subtitle}</span>
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <h3 className="font-serif line-clamp-2 text-sm font-semibold text-fg group-hover:text-brand sm:text-base">
                          {item.title}
                        </h3>
                        <p className="mt-1 text-[11px] text-fg-muted">{item.author}</p>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5">
                        <strong className="text-xs font-bold text-brand sm:text-sm">
                          {formatRupiah(item.basePrice)}
                        </strong>
                        <ShoppingBag className="h-3.5 w-3.5 text-accent-gold" />
                      </div>
                    </div>
                  </Link>
                </SectionReveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 10. MONUMENTAL ARABIC QUOTE & CONTRIBUTOR CTA */}
      <section className="hero-pattern relative overflow-hidden py-20 text-parchment-50">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold-400/60 to-transparent"
        />
        <div className="mx-auto max-w-[960px] px-5 text-center">
          <SectionReveal>
            <span className="text-xs font-bold tracking-[0.2em] text-gold-300 uppercase">
              ❖ Maqolah Khidmah Turats ❖
            </span>
            <p
              lang="ar"
              dir="rtl"
              className="font-arab mt-5 text-3xl leading-[2] font-bold text-parchment-50 sm:text-4xl lg:text-[42px]"
            >
              مَنْ كَتَبَ عِلْمًا فَقَدْ أَحْيَا التُّرَاثَ، وَمَنْ حَفِظَ نُسْخَةً فَقَدْ صَانَ
              تَارِيْخَ أُمَّةٍ
            </p>
            <p className="mx-auto mt-4 max-w-2xl text-sm italic text-parchment-50/80 sm:text-base">
              “Barang siapa menuliskan ilmu, ia menghidupkan peradaban; dan barang siapa merawat
              satu naskah, ia menjaga ingatan sebuah umat.”
            </p>

            <div className="mt-10 rounded-3xl border border-gold-400/40 bg-black/20 p-7 backdrop-blur-xs sm:p-10">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-gold-500/20 text-gold-300">
                <Feather className="h-5 w-5" />
              </div>
              <h2 className="font-serif mt-4 text-2xl font-semibold sm:text-3xl">
                Memiliki Koleksi Naskah atau Tertarik Meneliti?
              </h2>
              <p className="mx-auto mt-2 max-w-xl text-sm text-parchment-50/80">
                Bergabunglah bersama jaringan filolog, pustakawan pesantren, dan kontributor
                Nahdlatut Turats untuk mendigitalisasi dan mengkaji khazanah Nusantara.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/kontributor/daftar"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-gradient-to-b from-[#d5b263] to-[#b78936] px-6 text-sm font-bold text-[#10281f] shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl"
                >
                  Daftar Jadi Kontributor <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/inventaris"
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-gold-400/60 bg-white/8 px-6 text-sm font-semibold text-parchment-50 transition hover:bg-white/15"
                >
                  <BookOpen className="h-4 w-4 text-gold-300" />
                  Inventarisasikan Naskah
                </Link>
              </div>
            </div>
          </SectionReveal>
        </div>
      </section>
    </>
  );
}
