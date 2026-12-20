import Image from 'next/image';
import Link from 'next/link';
import { BookOpen, FileText, PenLine, ShoppingBag, Users } from 'lucide-react';
import {
  HeroFloatingBadge,
  HeroMotionReveal,
  InteractiveHomeCard,
  LiveStatCounter,
} from '@/components/features/HomeMotion';
import { buildCanonicalUrl } from '@/lib/format';

const STATS = [
  { value: 12450, suffix: '+', label: 'Manuskrip Terdata' },
  { value: 1820, suffix: '+', label: 'Ulama Nusantara' },
  { value: 38, suffix: '', label: 'Provinsi Terinventarisasi' },
  { value: 7900, suffix: '+', label: 'Kitab Digital Terbuka' },
] as const;

export default function HomePage() {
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

      <section className="hero-pattern relative overflow-hidden pt-5 pb-20 text-parchment-50">
        <div className="mx-auto max-w-[1320px] px-5">
          <div className="relative grid min-h-[452px] items-center gap-8 rounded-md border border-gold-400/35 px-6 py-10 md:px-14 md:py-12 lg:grid-cols-[1.1fr_1.06fr]">
            <div className="pointer-events-none absolute inset-1.5 rounded border border-gold-400/15" />

            <HeroMotionReveal className="relative z-10">
              <h1 className="font-serif text-[32px] leading-[1.14] font-semibold tracking-tight sm:text-[42px] lg:text-[46px]">
                Menghubungkan Sanad,
                <br />
                Merawat Khazanah
                <br />
                Keilmuan Nusantara
              </h1>
              <p className="mt-5 max-w-[460px] text-[15px] leading-relaxed text-parchment-50/80">
                Portal digitalisasi, inventarisasi, dan kajian turats karya para ulama Nusantara
                dari abad ke-16 hingga kontemporer.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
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
                <div className="hero-mask relative w-full overflow-hidden rounded-2xl">
                  <Image
                    src="/images/hero-manuscript.jpg"
                    alt="Manuskrip iluminasi Nusantara terbuka dengan kaca pembesar"
                    width={1280}
                    height={720}
                    priority
                    className="h-[240px] w-full object-cover sm:h-[340px]"
                  />
                </div>
              </HeroMotionReveal>

              <HeroFloatingBadge
                delay={0.28}
                drift={6}
                className="absolute top-2 right-6 hidden rounded-lg border border-gold-400/55 bg-emerald-950/85 px-3.5 py-2 backdrop-blur sm:block"
              >
                <strong className="block text-xs text-gold-300">Naskah Pegon</strong>
                <small className="text-[10.5px] text-parchment-50/80">
                  Abad 18 • Mushaf &amp; Syarah
                </small>
              </HeroFloatingBadge>

              <HeroFloatingBadge
                delay={0.4}
                drift={-5}
                className="absolute bottom-2 left-8 hidden rounded-lg border border-gold-400/55 bg-emerald-950/85 px-3.5 py-2 backdrop-blur sm:block"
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

      <div className="relative z-10 mx-auto -mt-10 mb-10 max-w-[1040px] px-5">
        <HeroMotionReveal delay={0.2}>
          <div className="grid grid-cols-2 gap-4 rounded-2xl border border-gold-400/70 bg-surface px-6 py-5 shadow-md md:grid-cols-4">
            {STATS.map((stat) => (
              <div key={stat.label} className="text-center">
                <strong className="font-serif block text-[26px] font-semibold text-brand tabular-nums sm:text-[31px]">
                  <LiveStatCounter value={stat.value} suffix={stat.suffix} />
                </strong>
                <span className="mt-1 block text-xs font-medium text-fg-muted">{stat.label}</span>
              </div>
            ))}
          </div>
        </HeroMotionReveal>
      </div>

      <main className="mx-auto max-w-[1320px] px-5 pb-12">
        <HeroMotionReveal delay={0.1} className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold tracking-wider text-accent-gold uppercase">
              Khazanah Nusantara Terpilih
            </p>
            <h2 className="font-serif text-[26px] font-semibold text-fg sm:text-[32px]">
              Pusat Eksplorasi Turats Nusantara
            </h2>
          </div>
        </HeroMotionReveal>

        <div className="grid gap-5 lg:grid-cols-3">
          <InteractiveHomeCard
            delay={0.05}
            className="rounded-2xl border border-line bg-surface p-5 shadow-sm transition-colors hover:border-line-strong hover:shadow-md"
          >
            <div className="mb-3.5 flex items-center gap-2.5">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-line bg-surface-soft text-accent-gold">
                <BookOpen className="h-4 w-4" />
              </span>
              <h3 className="font-serif text-lg font-semibold text-fg">
                Pustaka Digital &amp; Manuskrip
              </h3>
            </div>
            <Image
              src="/images/card-kitab.jpg"
              alt="Kitab Siraj ath-Thalibin"
              width={640}
              height={420}
              className="mb-3.5 h-52 w-full rounded-xl border border-line object-cover"
            />
            <p
              lang="ar"
              dir="rtl"
              className="font-arab mb-3 rounded-lg border border-line bg-surface-soft px-3 py-2 text-right text-lg text-brand"
            >
              سِرَاجُ الطَّالِبِيْنَ · شَرْحُ مِنْهَاجِ الْعَابِدِيْنَ
            </p>
            <h4 className="text-sm font-bold text-fg">
              Kitab Siraj ath-Thalibin – Syekh Ihsan Jampes
            </h4>
            <p className="mt-1 mb-3 text-xs text-fg-muted">
              Salinan Pegon &amp; Arab abad ke-19 · Kertas Eropa · 340 halaman.
            </p>
            <Link href="/pustaka" className="text-xs font-bold text-brand hover:text-accent-gold">
              Buka Pembaca Digital →
            </Link>
          </InteractiveHomeCard>

          <div className="flex flex-col gap-5">
            <InteractiveHomeCard
              delay={0.12}
              className="rounded-2xl border border-line bg-surface p-5 shadow-sm transition-colors hover:border-line-strong hover:shadow-md"
            >
              <div className="mb-3.5 flex items-center gap-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-line bg-surface-soft text-accent-gold">
                  <Users className="h-4 w-4" />
                </span>
                <h3 className="font-serif text-lg font-semibold text-fg">
                  Direktori Ulama Nusantara
                </h3>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { name: 'KH. Hasyim Asy’ari', img: '/images/portrait-ulama-2.jpg' },
                  { name: 'Syekh Nawawi', img: '/images/portrait-ulama-1.jpg' },
                  { name: 'Syaikhona Kholil', img: '/images/portrait-ulama-3.jpg' },
                ].map((u) => (
                  <Link
                    key={u.name}
                    href="/ulama"
                    className="rounded-xl border border-line bg-surface-soft p-2 text-center transition hover:border-gold-500"
                  >
                    <Image
                      src={u.img}
                      alt={u.name}
                      width={120}
                      height={140}
                      className="mx-auto mb-1.5 h-16 w-14 rounded-lg border border-gold-400/60 object-cover object-top"
                    />
                    <span className="block text-[10.5px] leading-tight font-bold text-fg">
                      {u.name}
                    </span>
                  </Link>
                ))}
              </div>
            </InteractiveHomeCard>

            <InteractiveHomeCard
              delay={0.18}
              className="rounded-2xl border border-line bg-surface p-5 shadow-sm transition-colors hover:border-line-strong hover:shadow-md"
            >
              <div className="mb-3.5 flex items-center gap-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-line bg-surface-soft text-accent-gold">
                  <FileText className="h-4 w-4" />
                </span>
                <h3 className="font-serif text-lg font-semibold text-fg">Inventaris Turats</h3>
              </div>
              <p className="text-xs leading-relaxed text-fg-muted">
                Dokumentasi fisik &amp; kodikologi lengkap: kode{' '}
                <strong className="text-fg">NT-0294</strong>, aksara Pegon Jawa, kertas dluwang,
                kondisi terawat, terverifikasi digital.
              </p>
              <Link
                href="/inventaris"
                className="mt-3 inline-block text-xs font-bold text-brand hover:text-accent-gold"
              >
                Lihat Katalog Kodikologi →
              </Link>
            </InteractiveHomeCard>
          </div>

          <div className="flex flex-col gap-5">
            <InteractiveHomeCard
              delay={0.16}
              className="rounded-2xl border border-line bg-surface p-5 shadow-sm transition-colors hover:border-line-strong hover:shadow-md"
            >
              <div className="mb-3.5 flex items-center gap-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-line bg-surface-soft text-accent-gold">
                  <PenLine className="h-4 w-4" />
                </span>
                <h3 className="font-serif text-lg font-semibold text-fg">Resensi &amp; Wacana</h3>
              </div>
              <h4 className="text-sm font-bold text-fg">
                Bedah Kitab Kasyifatus Saja: Karya Monumental Ulama Banten
              </h4>
              <span className="mt-2 inline-block rounded-full bg-accent-gold-soft px-2.5 py-0.5 text-[10.5px] font-bold text-accent-gold">
                Resensi Kitab
              </span>
              <div className="mt-3">
                <Link
                  href="/wacana"
                  className="text-xs font-bold text-brand hover:text-accent-gold"
                >
                  Baca Selengkapnya →
                </Link>
              </div>
            </InteractiveHomeCard>

            <InteractiveHomeCard
              delay={0.22}
              className="rounded-2xl border border-line bg-surface p-5 shadow-sm transition-colors hover:border-line-strong hover:shadow-md"
            >
              <div className="mb-3.5 flex items-center gap-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-line bg-surface-soft text-accent-gold">
                  <ShoppingBag className="h-4 w-4" />
                </span>
                <h3 className="font-serif text-lg font-semibold text-fg">Turats Store</h3>
              </div>
              <p className="text-xs leading-relaxed text-fg-muted">
                Edisi kritis, tafsir, dan faksimili manuskrip berkualitas arsip untuk kolektor,
                peneliti, dan pesantren.
              </p>
              <Link
                href="/store"
                className="mt-3 inline-block text-xs font-bold text-brand hover:text-accent-gold"
              >
                Jelajahi Katalog Store →
              </Link>
            </InteractiveHomeCard>
          </div>
        </div>
      </main>
    </>
  );
}
