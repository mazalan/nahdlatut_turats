'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Archive,
  BookOpen,
  CalendarDays,
  ChevronRight,
  GitBranch,
  Home,
  LayoutDashboard,
  Library,
  MapPin,
  Menu,
  Newspaper,
  ScrollText,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { AppearanceControl } from '@/components/ui/AppearanceControl';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

const TABS = [
  { href: '/', label: 'Beranda', icon: Home },
  { href: '/kitab', label: 'Maktabah', icon: BookOpen },
  { href: '/wacana', label: 'Wacana', icon: Newspaper },
  { href: '/ulama', label: 'Ulama', icon: Users },
] as const;

const DRAWER_LINKS = [
  { href: '/kitab-nusantara', label: 'Kitab Nusantara', desc: 'Karya & turats ulama lokal', icon: Library },
  { href: '/peta-ulama', label: 'Peta Ulama', desc: 'Geografi sebaran Nusantara', icon: MapPin },
  { href: '/peta-sanad', label: 'Peta Sanad', desc: 'Jaringan guru–murid interaktif', icon: GitBranch },
  { href: '/pustaka', label: 'Pustaka Digital', desc: 'Koleksi naskah terpublikasi', icon: BookOpen },
  { href: '/inventaris', label: 'Inventaris Turats', desc: 'Katalog kodikologis', icon: ScrollText },
  { href: '/agenda', label: 'Turats Center', desc: 'Agenda, seminar & pameran', icon: CalendarDays },
  { href: '/store', label: 'Turats Store', desc: 'Publikasi cetak & edisi kritis', icon: ShoppingBag },
  { href: '/tim', label: 'Profil Tim', desc: 'Dewan redaksi & kurator', icon: Users },
] as const;

export function MobileBottomNav() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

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
      <nav
        aria-label="Navigasi Mobile"
        className="fixed right-0 bottom-0 left-0 z-40 grid grid-cols-5 border-t border-line/90 bg-surface-soft/95 px-1.5 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom))] backdrop-blur-lg md:hidden"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active =
            tab.href === '/'
              ? pathname === '/'
              : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`relative flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] transition active:scale-95 ${
                active ? 'font-bold text-brand' : 'font-medium text-fg-muted'
              }`}
            >
              {active ? (
                <span className="absolute -top-1.5 h-[3px] w-7 rounded-b-full bg-gold-500" />
              ) : null}
              <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.4 : 1.9} />
              <span>{tab.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Buka semua menu aplikasi"
          className={`relative flex min-h-[46px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] transition active:scale-95 ${
            menuOpen ? 'font-bold text-brand' : 'font-medium text-fg-muted'
          }`}
        >
          <Menu className="h-[19px] w-[19px]" strokeWidth={menuOpen ? 2.4 : 1.9} />
          <span>Menu</span>
        </button>
      </nav>

      {/* Native-feel Full Navigation Bottom Sheet */}
      <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="mobile-overlay-enter fixed inset-0 z-[95] bg-emerald-950/55 backdrop-blur-[2px] md:hidden" />
          <Dialog.Content className="mobile-sheet-enter fixed inset-x-0 bottom-0 z-[96] flex max-h-[86dvh] flex-col overflow-hidden rounded-t-3xl border-t border-line bg-surface text-fg shadow-2xl outline-none md:hidden">
            <div className="mx-auto mt-2.5 h-1.5 w-11 shrink-0 rounded-full bg-line" />

            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <div>
                <Dialog.Title className="font-serif text-lg font-semibold text-fg">
                  Jelajah Nahdlatut Turats
                </Dialog.Title>
                <p className="text-[11px] text-fg-muted">Seluruh kanal &amp; pengaturan tampilan</p>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Tutup menu"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface-soft text-fg-muted active:scale-95"
                >
                  <X className="h-4 w-4" />
                </button>
              </Dialog.Close>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 pb-[calc(20px+env(safe-area-inset-bottom))]">
              {/* Theme & Font Quick Row */}
              <div className="flex items-center justify-between rounded-2xl border border-line bg-surface-soft px-3.5 py-2.5">
                <span className="text-xs font-semibold text-fg">Tampilan &amp; Huruf</span>
                <div className="flex items-center gap-1.5">
                  <AppearanceControl />
                  <ThemeToggle />
                </div>
              </div>

              {/* Navigation Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                {DRAWER_LINKS.map((item) => {
                  const Icon = item.icon;
                  const active = pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      className={`flex flex-col gap-1.5 rounded-2xl border p-3 transition active:scale-[0.98] ${
                        active
                          ? 'border-brand bg-brand-soft/60 text-brand'
                          : 'border-line bg-surface-soft text-fg'
                      }`}
                    >
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-surface text-brand shadow-xs">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <strong className="block text-xs font-bold leading-snug">{item.label}</strong>
                        <span className="block text-[10px] leading-tight text-fg-muted">
                          {item.desc}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>

              {/* Quick Workspace / Contributor Actions */}
              <div className="grid gap-2 pt-1">
                <Link
                  href="/admin/arsip"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-between rounded-2xl border border-line bg-surface-soft px-4 py-3 text-xs font-semibold text-fg active:scale-[0.98]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Archive className="h-4 w-4 text-brand" />
                    Brankas Arsip Internal
                  </span>
                  <ChevronRight className="h-4 w-4 text-fg-muted" />
                </Link>
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-between rounded-2xl bg-brand px-4 py-3 text-xs font-semibold text-brand-fg shadow-xs active:scale-[0.98]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <LayoutDashboard className="h-4 w-4 text-gold-300" />
                    Masuk Panel / Gabung Kontributor
                  </span>
                  <ChevronRight className="h-4 w-4 text-gold-300" />
                </Link>
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
