'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Search, X } from 'lucide-react';
import { useState } from 'react';
import { AppearanceControl } from '@/components/ui/AppearanceControl';
import { CommandPalette } from '@/components/ui/CommandPalette';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

interface NavLinkItem {
  href: string;
  label: string;
}

const NAV_ITEMS: readonly NavLinkItem[] = [
  { href: '/', label: 'Beranda' },
  { href: '/kitab', label: 'Maktabah Kitab' },
  { href: '/wacana', label: 'Wacana' },
  { href: '/ulama', label: 'Direktori Ulama' },
  { href: '/pustaka', label: 'Pustaka Digital' },
  { href: '/inventaris', label: 'Inventaris Turats' },
  { href: '/turats-center', label: 'Turats Center' },
  { href: '/store', label: 'Store' },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);

  if (
    pathname.startsWith('/admin') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/setup') ||
    /^\/kitab\/.+/.test(pathname)
  ) {
    return null;
  }

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-line bg-surface-soft/95 backdrop-blur-md">
        <div className="mx-auto flex h-[68px] max-w-[1340px] items-center justify-between gap-4 px-5">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <svg className="h-10 w-10 shrink-0" viewBox="0 0 48 48" fill="none" aria-hidden="true">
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
            <div className="leading-tight">
              <span className="font-display block text-[17px] font-bold tracking-wide text-brand sm:text-[19px]">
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
              aria-label="Cari cepat menu, kitab, dan ulama"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Cari kitab, ulama, naskah...</span>
              <kbd className="hidden rounded border border-line bg-surface-soft px-1.5 py-0.5 text-[10px] sm:inline">
                ⌘K
              </kbd>
            </button>
            <AppearanceControl />
            <ThemeToggle />
            <Link
              href="/admin"
              className="hidden px-2 py-2 text-[13px] font-semibold text-brand transition hover:text-accent-gold sm:inline-block"
            >
              Admin
            </Link>
            <Link
              href="/kontributor/daftar"
              className="hidden h-9 items-center rounded-full bg-brand px-4 text-[12.5px] font-semibold text-brand-fg transition hover:bg-brand-hover sm:inline-flex"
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

        <nav
          aria-label="Navigasi Utama"
          className="hidden border-t border-line bg-surface-elevated xl:block"
        >
          <div className="mx-auto flex h-11 max-w-[1340px] items-center justify-center gap-7 px-5 text-[13px] font-medium text-fg-secondary">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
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
        </nav>
      </header>

      <CommandPalette mode="public" open={cmdOpen} onOpenChange={setCmdOpen} />

      {drawerOpen ? (
        <div
          className="fixed inset-0 z-50 bg-emerald-950/60 backdrop-blur-sm xl:hidden"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="flex h-full w-[min(300px,84vw)] flex-col gap-1 border-r border-line bg-surface-soft p-5 text-fg shadow-2xl"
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
                className="rounded-lg px-3 py-2.5 text-sm font-semibold text-fg transition hover:bg-surface-elevated"
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-4 border-t border-line pt-4">
              <Link
                href="/login"
                onClick={() => setDrawerOpen(false)}
                className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-brand transition hover:bg-surface-elevated"
              >
                Login &amp; Verifikasi 2FA
              </Link>
              <Link
                href="/admin"
                onClick={() => setDrawerOpen(false)}
                className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-brand transition hover:bg-surface-elevated"
              >
                Admin Dashboard (RBAC)
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
