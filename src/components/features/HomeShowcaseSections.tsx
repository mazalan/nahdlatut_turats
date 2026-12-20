'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  MapPin,
  Maximize2,
  PenLine,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import type { HomeTimelineEra } from '@/lib/dal/home';

/* -------------------------------------------------------------------------- */
/* 1. Interactive Bento Filter Strip                                          */
/* -------------------------------------------------------------------------- */

type ExploreFilter = 'all' | 'manuskrip' | 'ulama' | 'wacana' | 'store';

const EXPLORE_TABS: readonly { id: ExploreFilter; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'manuskrip', label: 'Manuskrip' },
  { id: 'ulama', label: 'Ulama' },
  { id: 'wacana', label: 'Wacana & Resensi' },
  { id: 'store', label: 'Turats Store' },
];

export function HomeExplorationBento() {
  const [active, setActive] = useState<ExploreFilter>('all');

  const show = (tab: Exclude<ExploreFilter, 'all'>): boolean => active === 'all' || active === tab;

  return (
    <section className="mx-auto max-w-[1320px] px-5 pt-4 pb-16">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-wider text-accent-gold uppercase">
            Khazanah Nusantara Terpilih
          </p>
          <h2 className="font-serif text-[26px] font-semibold text-fg sm:text-[34px]">
            Pusat Eksplorasi Turats Nusantara
          </h2>
        </div>

        <div
          role="tablist"
          aria-label="Filter modul eksplorasi"
          className="flex flex-wrap gap-1.5 rounded-full border border-line bg-surface p-1 shadow-xs"
        >
          {EXPLORE_TABS.map((tab) => {
            const isSelected = active === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActive(tab.id)}
                className={`relative cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  isSelected ? 'text-brand-fg' : 'text-fg-secondary hover:text-fg'
                }`}
              >
                {isSelected ? (
                  <motion.span
                    layoutId="home-explore-tab-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-brand shadow-xs"
                  />
                ) : null}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <motion.div layout className="grid gap-5 lg:grid-cols-3">
        {show('manuskrip') ? (
          <motion.div
            layout
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32 }}
            className="group rounded-2xl border border-line bg-surface p-5 shadow-sm transition-colors hover:border-gold-400/70 hover:shadow-md"
          >
            <div className="mb-3.5 flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface-soft text-accent-gold">
                <BookOpen className="h-4 w-4" />
              </span>
              <h3 className="font-serif text-lg font-semibold text-fg">
                Pustaka Digital &amp; Manuskrip
              </h3>
            </div>
            <div className="relative mb-3.5 h-52 w-full overflow-hidden rounded-xl border border-line bg-surface-soft">
              <Image
                src="/images/card-kitab.jpg"
                alt="Kitab Siraj ath-Thalibin"
                fill
                sizes="(max-width: 1024px) 100vw, 400px"
                className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              />
            </div>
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
            <Link
              href="/pustaka"
              className="inline-flex items-center gap-1 text-xs font-bold text-brand hover:text-accent-gold"
            >
              Buka Pembaca Digital <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </motion.div>
        ) : null}

        {show('ulama') || show('manuskrip') ? (
          <div className="flex flex-col gap-5">
            {show('ulama') ? (
              <motion.div
                layout
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.34 }}
                className="group rounded-2xl border border-line bg-surface p-5 shadow-sm transition-colors hover:border-gold-400/70 hover:shadow-md"
              >
                <div className="mb-3.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface-soft text-accent-gold">
                      <Users className="h-4 w-4" />
                    </span>
                    <h3 className="font-serif text-lg font-semibold text-fg">
                      Direktori Ulama Nusantara
                    </h3>
                  </div>
                  <Link href="/ulama/indeks" className="text-[11px] font-semibold text-brand hover:underline">
                    Indeks A–Z
                  </Link>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    {
                      name: 'KH. Hasyim Asy’ari',
                      img: '/images/portrait-ulama-2.jpg',
                      href: '/ulama/kh-hasyim-asyari',
                    },
                    {
                      name: 'Syekh Nawawi',
                      img: '/images/portrait-ulama-1.jpg',
                      href: '/ulama/syaikh-nawawi-al-bantani',
                    },
                    {
                      name: 'Syaikhona Kholil',
                      img: '/images/portrait-ulama-3.jpg',
                      href: '/ulama',
                    },
                  ].map((u) => (
                    <Link
                      key={u.name}
                      href={u.href}
                      className="group rounded-xl border border-line bg-surface-soft p-2 text-center transition hover:border-gold-500"
                    >
                      <div className="relative mx-auto mb-1.5 h-16 w-14 overflow-hidden rounded-lg border border-gold-400/60">
                        <Image
                          src={u.img}
                          alt={u.name}
                          fill
                          sizes="80px"
                          className="object-cover object-top transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <span className="block text-[10.5px] leading-tight font-bold text-fg">
                        {u.name}
                      </span>
                    </Link>
                  ))}
                </div>
              </motion.div>
            ) : null}

            {show('manuskrip') ? (
              <motion.div
                layout
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.36 }}
                className="group rounded-2xl border border-line bg-surface p-5 shadow-sm transition-colors hover:border-gold-400/70 hover:shadow-md"
              >
                <div className="mb-3 flex items-center gap-2.5">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface-soft text-accent-gold">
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
                  className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-brand hover:text-accent-gold"
                >
                  Lihat Katalog Kodikologi <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </motion.div>
            ) : null}
          </div>
        ) : null}

        {show('wacana') || show('store') ? (
          <div className="flex flex-col gap-5">
            {show('wacana') ? (
              <motion.div
                layout
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
                className="group rounded-2xl border border-line bg-surface p-5 shadow-sm transition-colors hover:border-gold-400/70 hover:shadow-md"
              >
                <div className="mb-3 flex items-center gap-2.5">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface-soft text-accent-gold">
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
                    href="/wacana/kasyifatus-saja"
                    className="inline-flex items-center gap-1 text-xs font-bold text-brand hover:text-accent-gold"
                  >
                    Baca Selengkapnya <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </motion.div>
            ) : null}

            {show('store') ? (
              <motion.div
                layout
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.38 }}
                className="group rounded-2xl border border-line bg-surface p-5 shadow-sm transition-colors hover:border-gold-400/70 hover:shadow-md"
              >
                <div className="mb-3 flex items-center gap-2.5">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface-soft text-accent-gold">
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
                  className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-brand hover:text-accent-gold"
                >
                  Jelajahi Katalog Store <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </motion.div>
            ) : null}
          </div>
        ) : null}
      </motion.div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Editorial Masonry Gallery with Keyboard-Accessible Lightbox             */
/* -------------------------------------------------------------------------- */

export interface GalleryFrameItem {
  id: string;
  src: string;
  title: string;
  category: string;
  caption: string;
  spanClass: string;
}

const GALLERY_ITEMS: readonly GalleryFrameItem[] = [
  {
    id: 'gal-library',
    src: '/images/gallery-library-shelves.jpg',
    title: 'Ruang Pustaka Riset Khazanah',
    category: 'Arsitektur & Arsip',
    caption:
      'Rak kayu jati dengan ribuan jilid kitab klasik yang diindeks secara tematik dan digital untuk kenyamanan peneliti lintas generasi.',
    spanClass: 'md:col-span-2 md:row-span-1 h-64 sm:h-72',
  },
  {
    id: 'gal-illumination',
    src: '/images/gallery-illumination-detail.jpg',
    title: 'Ornamen Zukhruf Pembuka Mushaf',
    category: 'Iluminasi Emas',
    caption:
      'Detail bingkai geometris nabati berpadu tinta emas kuno, biru lapis, dan hijau zamrud pada lembar pembuka manuskrip.',
    spanClass: 'md:col-span-1 md:row-span-2 h-72 md:h-auto',
  },
  {
    id: 'gal-pegon',
    src: '/images/gallery-pegon-closeup.jpg',
    title: 'Kaligrafi Pegon & Kertas Dluwang',
    category: 'Filologi Nusantara',
    caption:
      'Goresan tinta karbon dan rubrikasi merah pada kertas kulit kayu dluwang yang menjadi saksi tradisi anotasi pesantren.',
    spanClass: 'h-60 sm:h-64',
  },
  {
    id: 'gal-conservation',
    src: '/images/gallery-conservation-desk.jpg',
    title: 'Meja Konservasi & Kurasi Fisik',
    category: 'Restorasi Naskah',
    caption:
      'Penanganan preventif manuskrip tua menggunakan sarung tangan katun dan kuas halus sebelum masuk tahap pemindaian digital.',
    spanClass: 'h-60 sm:h-64',
  },
  {
    id: 'gal-exhibition',
    src: '/images/gallery-exhibition-hall.jpg',
    title: 'Galeri Pameran Manuskrip',
    category: 'Turats Center',
    caption:
      'Ruang display museum berstandar suhu dan cahaya rendah untuk memperkenalkan naskah asli Nusantara kepada masyarakat luas.',
    spanClass: 'md:col-span-2 h-64 sm:h-72',
  },
  {
    id: 'gal-study',
    src: '/images/gallery-pesantren-study.jpg',
    title: 'Tradisi Rehal, Qalam & Sorogan',
    category: 'Khazanah Pesantren',
    caption:
      'Simbol keabadian sanad keilmuan: kitab terbuka di atas rehal kayu jati, tinta kuningan, dan cahaya pagi ruang ngaji.',
    spanClass: 'h-64 sm:h-72',
  },
];

export function HomeGalleryLightbox() {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  useEffect(() => {
    if (selectedIdx === null) return;
    function onKey(e: KeyboardEvent): void {
      if (e.key === 'Escape') setSelectedIdx(null);
      if (e.key === 'ArrowRight') {
        setSelectedIdx((i) => (i === null ? null : (i + 1) % GALLERY_ITEMS.length));
      }
      if (e.key === 'ArrowLeft') {
        setSelectedIdx((i) =>
          i === null ? null : (i - 1 + GALLERY_ITEMS.length) % GALLERY_ITEMS.length,
        );
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedIdx]);

  const activeItem = selectedIdx !== null ? GALLERY_ITEMS[selectedIdx] : null;

  return (
    <section className="mx-auto max-w-[1320px] px-5 py-16">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-wider text-accent-gold uppercase">
            Galeri Visual &amp; Konservasi
          </p>
          <h2 className="font-serif text-[26px] font-semibold text-fg sm:text-[34px]">
            Potret Khazanah &amp; Laboratorium Turats
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-fg-muted">
            Dokumentasi visual tradisi penyalinan, iluminasi zukhruf, konservasi fisik, dan ruang
            pameran naskah Nusantara. Klik foto untuk tampilan penuh.
          </p>
        </div>
        <Link
          href="/turats-center"
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-xs font-semibold text-fg transition hover:border-gold-400 hover:text-brand"
        >
          Kunjungi Turats Center <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-3 md:auto-rows-[265px]">
        {GALLERY_ITEMS.map((item, idx) => (
          <motion.button
            key={item.id}
            type="button"
            onClick={() => setSelectedIdx(idx)}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 'some' }}
            transition={{ duration: 0.45, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
            className={`group relative cursor-pointer overflow-hidden rounded-2xl border border-line bg-surface-soft text-left shadow-xs transition-colors hover:border-gold-400/80 hover:shadow-lg ${item.spanClass
              .replace(/\bh-64\s+sm:h-72\b/g, 'h-60 sm:h-64 md:h-full')
              .replace(/\bh-60\s+sm:h-64\b/g, 'h-56 sm:h-64 md:h-full')
              .replace(/\bh-72\s+md:h-auto\b/g, 'h-72 md:h-full')}`}
          >
            <Image
              src={item.src}
              alt={item.title}
              fill
              sizes="(max-width: 768px) 100vw, 60vw"
              className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-85 transition-opacity group-hover:opacity-95" />
            <span className="absolute top-3.5 right-3.5 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/35 text-white opacity-0 backdrop-blur-xs transition-all duration-300 group-hover:opacity-100">
              <Maximize2 className="h-3.5 w-3.5" />
            </span>
            <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
              <span className="inline-block rounded-full bg-gold-400/90 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-emerald-950 uppercase">
                {item.category}
              </span>
              <h3 className="font-serif mt-1.5 text-lg font-semibold text-white sm:text-xl">
                {item.title}
              </h3>
            </div>
          </motion.button>
        ))}
      </div>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {activeItem && selectedIdx !== null ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setSelectedIdx(null)}
            className="fixed inset-0 z-[110] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label={activeItem.title}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.22 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-4xl overflow-hidden rounded-3xl border border-gold-400/35 bg-[#0b1814] shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setSelectedIdx(null)}
                aria-label="Tutup galeri"
                className="absolute top-4 right-4 z-10 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white backdrop-blur hover:bg-black/80"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="relative h-[52vh] max-h-[520px] w-full bg-black">
                <Image
                  src={activeItem.src}
                  alt={activeItem.title}
                  fill
                  sizes="100vw"
                  className="object-contain"
                />
                <button
                  type="button"
                  onClick={() =>
                    setSelectedIdx((selectedIdx - 1 + GALLERY_ITEMS.length) % GALLERY_ITEMS.length)
                  }
                  aria-label="Foto sebelumnya"
                  className="absolute top-1/2 left-3 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white backdrop-blur hover:bg-black/85"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIdx((selectedIdx + 1) % GALLERY_ITEMS.length)}
                  aria-label="Foto berikutnya"
                  className="absolute top-1/2 right-3 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white backdrop-blur hover:bg-black/85"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 p-5 text-parchment-50 sm:px-7">
                <div className="max-w-2xl">
                  <span className="text-[10.5px] font-bold tracking-wider text-gold-300 uppercase">
                    {activeItem.category} · {selectedIdx + 1} / {GALLERY_ITEMS.length}
                  </span>
                  <h3 className="font-serif mt-1 text-xl font-semibold">{activeItem.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-parchment-50/75 sm:text-sm">
                    {activeItem.caption}
                  </p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Interactive Century Timeline of Ulama Nusantara                         */
/* -------------------------------------------------------------------------- */

export function HomeCenturyTimeline({ eras }: { eras: readonly HomeTimelineEra[] }) {
  const [activeIndex, setActiveIndex] = useState(Math.min(3, Math.max(0, eras.length - 1)));
  const current = eras[activeIndex] ?? eras[0];

  if (!current) return null;

  return (
    <section className="border-y border-line bg-surface-soft/75 py-16">
      <div className="mx-auto max-w-[1320px] px-5">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold tracking-wider text-accent-gold uppercase">
              Linimasa Sanad Keilmuan
            </p>
            <h2 className="font-serif text-[26px] font-semibold text-fg sm:text-[34px]">
              Jejak Ulama Nusantara Lintas Abad
            </h2>
          </div>
          <Link
            href="/peta-sanad"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-brand hover:text-accent-gold"
          >
            Lihat Peta Jaringan Sanad <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Interactive Century Rail */}
        <div className="relative mb-8 flex gap-2 overflow-x-auto pb-2">
          {eras.map((era, idx) => {
            const isSelected = idx === activeIndex;
            return (
              <button
                key={era.century}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`relative shrink-0 cursor-pointer rounded-2xl border px-5 py-3 text-left transition ${
                  isSelected
                    ? 'border-gold-400 bg-brand text-parchment-50 shadow-md'
                    : 'border-line bg-surface text-fg hover:border-gold-400/60'
                }`}
              >
                <span
                  className={`block font-serif text-lg font-bold ${
                    isSelected ? 'text-gold-300' : 'text-brand'
                  }`}
                >
                  {era.eraLabel}
                </span>
                <span
                  className={`block text-[11px] ${
                    isSelected ? 'text-parchment-50/80' : 'text-fg-muted'
                  }`}
                >
                  {era.scholarName}
                </span>
              </button>
            );
          })}
        </div>

        {/* Spotlight Era Card */}
        <AnimatePresence mode="wait">
          <motion.div
            key={current.century}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="grid items-center gap-7 rounded-3xl border border-gold-400/45 bg-surface p-6 shadow-sm sm:p-9 lg:grid-cols-[240px_1fr]"
          >
            <div className="relative mx-auto h-60 w-52 overflow-hidden rounded-2xl border-2 border-gold-400/70 bg-surface-soft shadow-md lg:mx-0">
              <Image
                src={current.portrait}
                alt={current.scholarName}
                fill
                sizes="220px"
                className="object-cover object-top"
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-gold-soft px-3 py-1 font-bold text-[#8a5a10]">
                  {current.eraLabel} · {current.yearSpan}
                </span>
                <span className="inline-flex items-center gap-1 text-fg-muted">
                  <MapPin className="h-3.5 w-3.5 text-accent-gold" />
                  {current.region}
                </span>
              </div>

              <p lang="ar" dir="rtl" className="font-arab mt-3 text-right text-2xl text-brand sm:text-left">
                {current.arabicName}
              </p>
              <h3 className="font-serif mt-1 text-2xl font-semibold text-fg sm:text-3xl">
                {current.scholarName}
              </h3>
              <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-fg-secondary sm:text-[15.5px]">
                {current.summary}
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-dashed border-line pt-4">
                <div>
                  <span className="block text-[10.5px] font-bold tracking-wider text-fg-muted uppercase">
                    Karya Monumental
                  </span>
                  <strong className="font-serif text-base text-fg">{current.masterpiece}</strong>
                </div>
                <Link
                  href={current.href}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-brand px-5 text-xs font-semibold text-brand-fg shadow-xs transition hover:bg-brand-hover"
                >
                  Telusuri Biografi &amp; Sanad <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
