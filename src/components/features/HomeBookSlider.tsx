'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { BookCover } from '@/components/features/maktabah/BookCover';
import type { HomeBookCard } from '@/lib/dal/home';

interface HomeBookSliderProps {
  books: readonly HomeBookCard[];
  autoplayEnabled?: boolean;
  delayMs?: number;
}

export function HomeBookSlider({
  books,
  autoplayEnabled = true,
  delayMs = 3800,
}: HomeBookSliderProps) {
  const safeDelay = Math.min(15000, Math.max(1500, delayMs));
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [snapCount, setSnapCount] = useState(0);

  const [emblaRef, emblaApi] = useEmblaCarousel(
    {
      loop: true,
      align: 'start',
      dragFree: false,
      slidesToScroll: 1,
    },
    autoplayEnabled
      ? [
          Autoplay({
            delay: safeDelay,
            stopOnInteraction: false,
            stopOnMouseEnter: true,
          }),
        ]
      : [],
  );

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
    setSnapCount(emblaApi.scrollSnapList().length);
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    const raf = window.requestAnimationFrame(onSelect);
    emblaApi.on('select', onSelect);
    emblaApi.on('reInit', onSelect);
    if (autoplayEnabled) {
      emblaApi.plugins().autoplay?.play();
    }
    return () => {
      window.cancelAnimationFrame(raf);
      emblaApi.off('select', onSelect);
      emblaApi.off('reInit', onSelect);
    };
  }, [emblaApi, onSelect, autoplayEnabled]);

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);
  const scrollTo = useCallback((idx: number) => emblaApi?.scrollTo(idx), [emblaApi]);

  if (books.length === 0) return null;

  return (
    <div className="relative">
      {/* Side edge fade gradients so books dissolve seamlessly into the dark emerald band */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 hidden w-12 bg-gradient-to-r from-[#092920] to-transparent sm:block sm:w-20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 hidden w-12 bg-gradient-to-l from-[#092920] to-transparent sm:block sm:w-20"
        />

        {/* Prev / Next floating buttons */}
        <button
          type="button"
          onClick={scrollPrev}
          aria-label="Geser kitab sebelumnya"
          className="absolute top-[38%] -left-2 z-20 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-gold-400/50 bg-[#08261d]/90 text-gold-200 shadow-lg backdrop-blur transition hover:border-gold-300 hover:bg-gold-400 hover:text-emerald-950 md:inline-flex"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={scrollNext}
          aria-label="Geser kitab berikutnya"
          className="absolute top-[38%] -right-2 z-20 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-gold-400/50 bg-[#08261d]/90 text-gold-200 shadow-lg backdrop-blur transition hover:border-gold-300 hover:bg-gold-400 hover:text-emerald-950 md:inline-flex"
        >
          <ChevronRight className="h-5 w-5" />
        </button>

        {/* Embla Viewport */}
        <div ref={emblaRef} className="overflow-hidden px-1 py-2 sm:px-6">
          <div className="-ml-4 flex sm:-ml-5">
            {books.map((book) => (
              <div
                key={book.slug}
                className="min-w-0 shrink-0 grow-0 basis-[66%] pl-4 sm:basis-[38%] sm:pl-5 md:basis-[27%] lg:basis-[21%]"
              >
                <Link href={`/kitab/${book.slug}`} className="group block focus:outline-none">
                  <div className="relative overflow-hidden rounded-xl shadow-[0_18px_36px_-18px_rgba(0,0,0,0.75)] ring-1 ring-white/10 transition-all duration-500 ease-out group-hover:ring-gold-400/75">
                    <div className="transition-transform duration-500 ease-out group-hover:scale-[1.03]">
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
                  </div>
                  {/* Soft physical shelf shadow under each book */}
                  <div
                    aria-hidden="true"
                    className="mx-3 mt-1.5 h-1.5 rounded-full bg-black/45 blur-[4px] transition-opacity duration-300 group-hover:opacity-80"
                  />
                  <div className="mt-2.5 px-0.5">
                    <h3
                      lang="ar"
                      dir="rtl"
                      className="font-arab truncate text-right text-base font-bold text-parchment-50 transition-colors group-hover:text-gold-300"
                    >
                      {book.titleAr}
                    </h3>
                    <p
                      className="mt-0.5 truncate text-right text-[11px] text-parchment-50/70"
                      dir="rtl"
                    >
                      {book.authorNameAr}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between text-[10.5px] text-gold-300/85">
                      <span className="truncate">{book.categoryName}</span>
                      <span className="shrink-0 tabular-nums">{book.totalPages} hlm</span>
                    </div>
                  </div>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Carousel Controls Bar (Mobile arrows + Dots + Autoplay note) */}
      <div className="mt-5 flex items-center justify-between gap-4 px-1 sm:px-6">
        <div className="flex items-center gap-1.5">
          {Array.from({ length: Math.min(snapCount, 8) }).map((_, i) => {
            const isActive = i === selectedIndex % Math.max(1, Math.min(snapCount, 8));
            return (
              <button
                key={i}
                type="button"
                onClick={() => scrollTo(i)}
                aria-label={`Lompat ke slide ${i + 1}`}
                className={`h-1.5 cursor-pointer rounded-full transition-all duration-300 ${
                  isActive
                    ? 'w-7 bg-gold-300'
                    : 'w-1.5 bg-parchment-50/30 hover:bg-parchment-50/55'
                }`}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={scrollPrev}
            aria-label="Sebelumnya"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-gold-400/45 bg-emerald-950/70 text-gold-200"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={scrollNext}
            aria-label="Berikutnya"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-gold-400/45 bg-emerald-950/70 text-gold-200"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <p className="hidden text-[11px] text-parchment-50/60 md:block">
          {autoplayEnabled
            ? `Slider otomatis (${(safeDelay / 1000).toFixed(1)} dtk) · jeda saat kursor di atas kitab`
            : 'Geser manual atau gunakan tombol panah'}
        </p>
      </div>
    </div>
  );
}
