'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AppearanceControl } from '@/components/ui/AppearanceControl';
import { CommandPalette } from '@/components/ui/CommandPalette';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

interface NavLinkItem {
  href: string;
  label: string;
}

const NAV_ITEMS: readonly NavLinkItem[] = [
  { href: '/', label: 'Beranda' },
  { href: '/kitab', label: 'Maktabah' },
  { href: '/kitab-nusantara', label: 'Kitab Nusantara' },
  { href: '/wacana', label: 'Wacana' },
  { href: '/ulama', label: 'Ulama' },
  { href: '/peta-ulama', label: 'Peta Ulama' },
  { href: '/peta-sanad', label: 'Peta Sanad' },
  { href: '/pustaka', label: 'Pustaka' },
  { href: '/store', label: 'Store' },
];

const DRAWER_EXTRA_ITEMS: readonly NavLinkItem[] = [
  { href: '/inventaris', label: 'Inventaris Turats' },
  { href: '/turats-center', label: 'Turats Center' },
  { href: '/agenda', label: 'Agenda & Seminar' },
  { href: '/tim', label: 'Tim Nahdlatut Turats' },
];

function BrandCrest({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path
        d="M24 2L29.5 10.5L39.5 8.5L37.5 18.5L46 24L37.5 29.5L39.5 39.5L29.5 37.5L24 46L18.5 37.5L8.5 39.5L10.5 29.5L2 24L10.5 18.5L8.5 8.5L18.5 10.5L24 2Z"
        fill="#0C3B2E"
        stroke="#C29642"
        strokeWidth="1.6"
      />
      <circle cx="24" cy="24" r="11" stroke="#E5C982" strokeWidth="1.1" />
      <path
        d="M24 15L26.5 21.5L33 24L26.5 26.5L24 33L21.5 26.5L15 24L21.5 21.5L24 15Z"
        fill="#D4B062"
      />
    </svg>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    let ticking = false;
    const onScroll = (): void => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const y = window.scrollY;
        // Generous hysteresis prevents scroll-bounce oscillation near the threshold
        setScrolled((prev) => (prev ? y > 24 : y >= 96));
        ticking = false;
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (
    pathname.startsWith('/admin') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/setup') ||
    pathname.startsWith('/kontributor/daftar') ||
    pathname.startsWith('/peta-ulama') ||
    pathname.startsWith('/peta-sanad') ||
    /^\/kitab\/.+/.test(pathname)
  ) {
    return null;
  }

  return (
    <>
      <header
        className={`sticky top-0 z-50 border-b border-line bg-surface-soft/95 backdrop-blur-md transition-shadow duration-300 ${
          scrolled ? 'shadow-md' : 'shadow-none'
        }`}
      >
        {/* TOP BRAND BAR — Instant clean CSS grid collapse on desktop scroll (zero clipping/jitter) */}
        <div
          className={`xl:grid xl:transition-[grid-template-rows,opacity] xl:duration-200 xl:ease-out ${
            scrolled
              ? 'xl:pointer-events-none xl:grid-rows-[0fr] xl:opacity-0'
              : 'xl:grid-rows-[1fr] xl:opacity-100'
          }`}
        >
          <div className="xl:overflow-hidden">
            <div className="mx-auto flex h-[56px] max-w-[1380px] items-center justify-between gap-4 px-4 sm:h-[66px] sm:px-5">
              <Link href="/" className="flex shrink-0 items-center gap-2.5">
                <BrandCrest className="h-8 w-8 shrink-0 sm:h-10 sm:w-10" />
                <div className="leading-tight">
                  <span className="font-display block text-[15px] font-bold tracking-wide text-brand sm:text-[19px]">
                    NAHDLATUT TURATS
                  </span>
                  <span className="hidden text-[10px] text-fg-muted sm:block">
                    Pusat Khazanah &amp; Manuskrip Ulama Nusantara
                  </span>
                </div>
              </Link>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCmdOpen(true)}
                  className="flex h-9 cursor-pointer items-center gap-2 rounded-full border border-line bg-surface-elevated px-3 text-xs text-fg-muted transition hover:border-line-strong hover:text-fg"
                  aria-label="Cari cepat kitab, ulama, dan naskah"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Cari kitab, ulama, naskah...</span>
                  <kbd className="hidden rounded border border-line bg-surface-soft px-1.5 py-0.5 text-[10px] sm:inline">
                    ⌘K
                  </kbd>
                </button>

                {/* Mobile-only quick controls (desktop Font & Theme live in menu bar below!) */}
                <div className="flex items-center gap-1.5 xl:hidden">
                  <AppearanceControl />
                  <ThemeToggle />
                </div>

                <Link
                  href="/login"
                  className="hidden h-9 shrink-0 items-center rounded-full bg-brand px-4 text-[12.5px] font-semibold text-brand-fg shadow-xs transition hover:bg-brand-hover sm:inline-flex"
                >
                  Gabung Kontributor
                </Link>

                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  aria-label="Buka menu"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface text-fg xl:hidden"
                >
                  <Menu className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* NAVIGATION MENU BAR — Clean fixed slots, zero mid-width clipping */}
        <nav
          aria-label="Navigasi Utama"
          className={`hidden border-t transition-colors duration-200 xl:block ${
            scrolled
              ? 'border-transparent bg-surface/95 shadow-xs'
              : 'border-line bg-surface-elevated'
          }`}
        >
          <div className="mx-auto flex h-[50px] max-w-[1380px] items-center justify-between gap-4 px-5">
            {/* Left Slot: Compact Brand (shown cleanly when scrolled, never clipped!) */}
            <div className="flex w-[210px] shrink-0 items-center">
              {scrolled ? (
                <Link
                  href="/"
                  className="flex shrink-0 items-center gap-2 transition-opacity duration-200"
                >
                  <BrandCrest className="h-7 w-7 shrink-0" />
                  <span className="font-display whitespace-nowrap text-[14.5px] font-bold tracking-wide text-brand">
                    NAHDLATUT TURATS
                  </span>
                </Link>
              ) : null}
            </div>

            {/* Center Menu Links */}
            <div className="flex min-w-0 flex-1 items-center justify-center gap-4 text-[12.5px] font-medium text-fg-secondary 2xl:gap-6">
              {NAV_ITEMS.map((item) => {
                const isActive =
                  item.href === '/'
                    ? pathname === '/'
                    : item.href === '/kitab'
                      ? pathname === '/kitab' ||
                        (pathname.startsWith('/kitab/') && !pathname.startsWith('/kitab-nusantara'))
                      : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative rounded-md py-2.5 whitespace-nowrap outline-none transition hover:text-brand focus-visible:ring-2 focus-visible:ring-accent-gold/60 ${
                      isActive ? 'font-bold text-brand' : ''
                    }`}
                  >
                    {item.label}
                    {isActive ? (
                      <span className="absolute right-0 bottom-0 left-0 h-[2.5px] rounded-t bg-gradient-to-r from-gold-500 to-gold-300" />
                    ) : null}
                  </Link>
                );
              })}
            </div>

            {/* Right Slot: Font, Theme (+ Search & CTA when scrolled) */}
            <div className="flex w-[240px] shrink-0 items-center justify-end gap-1.5">
              {scrolled ? (
                <button
                  type="button"
                  onClick={() => setCmdOpen(true)}
                  aria-label="Cari cepat"
                  title="Cari cepat (⌘K)"
                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface-soft text-fg-muted transition hover:border-line-strong hover:text-fg"
                >
                  <Search className="h-3.5 w-3.5" />
                </button>
              ) : null}

              <AppearanceControl className="h-8 w-8 shrink-0 rounded-lg bg-surface-soft" />
              <ThemeToggle className="h-8 w-8 shrink-0 rounded-lg bg-surface-soft" />

              {scrolled ? (
                <Link
                  href="/login"
                  className="ml-0.5 inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full bg-brand px-3.5 text-[11.5px] font-semibold text-brand-fg shadow-xs transition hover:bg-brand-hover"
                >
                  Gabung
                </Link>
              ) : null}
            </div>
          </div>
        </nav>
      </header>

      <CommandPalette mode="public" open={cmdOpen} onOpenChange={setCmdOpen} />

      {drawerOpen ? (
        <div
          className="fixed inset-0 z-50 bg-emerald-950/60 backdrop-blur-sm xl:hidden"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="flex h-full w-[min(300px,84vw)] flex-col gap-0.5 overflow-y-auto border-r border-line bg-surface-soft p-5 text-fg shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-line pb-3">
              <strong className="font-display text-xl text-brand">Nahdlatut Turats</strong>
              <button
                type="button"
                aria-label="Tutup menu"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-line bg-surface-elevated text-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-fg transition hover:bg-surface-elevated"
              >
                {item.label}
              </Link>
            ))}
            <div className="my-2 border-t border-line pt-2">
              <p className="px-3 pb-1 text-[10px] font-bold tracking-wider text-fg-muted uppercase">
                Khazanah Lainnya
              </p>
              {DRAWER_EXTRA_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setDrawerOpen(false)}
                  className="block rounded-lg px-3 py-2 text-xs font-medium text-fg-secondary transition hover:bg-surface-elevated hover:text-fg"
                >
                  {item.label}
                </Link>
              ))}
            </div>
            <div className="mt-auto border-t border-line pt-4">
              <Link
                href="/login"
                onClick={() => setDrawerOpen(false)}
                className="flex h-10 w-full items-center justify-center rounded-full bg-brand text-xs font-semibold text-brand-fg shadow-xs transition hover:bg-brand-hover"
              >
                Gabung Kontributor
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
