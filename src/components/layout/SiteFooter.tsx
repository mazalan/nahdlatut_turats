'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function SiteFooter() {
  const pathname = usePathname();
  if (
    pathname.startsWith('/admin') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/setup') ||
    /^\/kitab\/.+/.test(pathname)
  ) {
    return null;
  }
  return (
    <footer className="mt-10 border-t-2 border-gold-500/40 bg-emerald-950 pb-24 text-parchment-50/80 md:pb-10">
      <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-6 px-5 py-10">
        <div>
          <strong className="font-display text-xl tracking-wide text-gold-300">
            NAHDLATUT TURATS
          </strong>
          <p className="mt-1 text-xs">
            Merawat khazanah keilmuan Islam Nusantara untuk generasi masa depan.
          </p>
        </div>
        <div className="flex flex-wrap gap-4 text-xs">
          <Link href="/pustaka" className="hover:text-gold-300">
            Pustaka Digital
          </Link>
          <Link href="/inventaris" className="hover:text-gold-300">
            Inventarisasi
          </Link>
          <Link href="/ulama" className="hover:text-gold-300">
            Direktori Ulama
          </Link>
          <Link href="/turats-center" className="hover:text-gold-300">
            Turats Center
          </Link>
          <Link href="/store" className="hover:text-gold-300">
            Store
          </Link>
          <Link href="/tim" className="hover:text-gold-300">
            Profil Tim
          </Link>
          <Link href="/admin" className="hover:text-gold-300">
            Admin RBAC
          </Link>
          <span>© {new Date().getFullYear()} Nahdlatut Turats</span>
        </div>
      </div>
    </footer>
  );
}
