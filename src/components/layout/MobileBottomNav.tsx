'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, Home, Menu, Newspaper, Users } from 'lucide-react';

const TABS = [
  { href: '/', label: 'Beranda', icon: Home },
  { href: '/wacana', label: 'Wacana', icon: Newspaper },
  { href: '/ulama', label: 'Ulama', icon: Users },
  { href: '/pustaka', label: 'Pustaka', icon: BookOpen },
  { href: '/tim', label: 'Menu', icon: Menu },
] as const;

export function MobileBottomNav() {
  const pathname = usePathname();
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
    <nav
      aria-label="Navigasi Mobile"
      className="fixed right-0 bottom-0 left-0 z-40 grid grid-cols-5 border-t border-line bg-surface-soft/95 px-2 pt-2 pb-[calc(8px+env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const active = tab.href === '/' ? pathname === '/' : pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`relative flex min-h-[46px] flex-col items-center justify-center gap-0.5 text-[10.5px] ${
              active ? 'font-bold text-brand' : 'font-medium text-fg-muted'
            }`}
          >
            {active ? (
              <span className="absolute -top-2 h-[3px] w-6 rounded-b bg-gold-500" />
            ) : null}
            <Icon className="h-5 w-5" />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
