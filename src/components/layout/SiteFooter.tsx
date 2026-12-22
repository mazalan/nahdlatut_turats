'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Mail, MapPin, Phone, Clock, ArrowUpRight } from 'lucide-react';
import type { GeneralSettings } from '@/lib/validators/settings';

const FALLBACK_GENERAL: GeneralSettings = {
  siteName: 'NAHDLATUT TURATS',
  tagline: 'Pusat Khazanah & Manuskrip Ulama Nusantara',
  description:
    'Merawat khazanah keilmuan Islam Nusantara melalui digitalisasi, inventarisasi kodikologis, dan kajian sanad untuk generasi masa depan.',
  contactEmail: 'redaksi@nahdlatutturats.id',
  contactPhone: '+62 812-0000-0000',
  officeAddress: 'Turats Center · Jombang & Jakarta, Indonesia',
  officeHours: 'Senin – Sabtu · 08.30 – 16.30 WIB',
  copyrightText: 'Nahdlatut Turats Nusantara',
  socialInstagram: '',
  socialYoutube: '',
  socialTwitter: '',
  socialTelegram: '',
};

const EXPLORE_LINKS = [
  { label: 'Maktabah Kitab Klasik', href: '/kitab' },
  { label: 'Kitab Nusantara', href: '/kitab-nusantara' },
  { label: 'Pustaka Digital & Manuskrip', href: '/pustaka' },
  { label: 'Inventarisasi Kodikologi', href: '/inventaris' },
  { label: 'Direktori Ulama Nusantara', href: '/ulama' },
  { label: 'Indeks Ulama (A–Z / أ–ي)', href: '/ulama/indeks' },
];

const PROGRAM_LINKS = [
  { label: 'Wacana, Berita & Resensi', href: '/wacana' },
  { label: 'Peta Ulama Nusantara', href: '/peta-ulama' },
  { label: 'Peta Jaringan Sanad', href: '/peta-sanad' },
  { label: 'Turats Center', href: '/turats-center' },
  { label: 'Agenda & Workshop', href: '/agenda' },
  { label: 'Turats Store', href: '/store' },
];

const ORG_LINKS = [
  { label: 'Profil Tim Nahdlatut Turats', href: '/tim' },
  { label: 'Daftar Jadi Kontributor', href: '/kontributor/daftar' },
  { label: 'Ruang Kerja Kontributor', href: '/kontributor/workspace' },
  { label: 'Masuk / Workspace Admin', href: '/admin' },
];

export function SiteFooter({ settings }: { settings?: GeneralSettings }) {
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

  const isArticleDetail = /^\/wacana\/.+/.test(pathname);
  const g = settings ?? FALLBACK_GENERAL;

  // On article detail pages, keep only a minimalist legal strip instead of the full 4-column directory
  if (isArticleDetail) {
    return (
      <footer className="mt-8 border-t border-line bg-surface-soft/70 pb-[calc(70px+env(safe-area-inset-bottom))] md:pb-0">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-5 py-4 text-[11.5px] text-fg-muted">
          <p>© {new Date().getFullYear()} {g.copyrightText}.</p>
          <div className="flex items-center gap-4">
            <Link href="/wacana" className="hover:text-brand">
              Semua Wacana
            </Link>
            <Link href="/kitab" className="hover:text-brand">
              Maktabah
            </Link>
          </div>
        </div>
      </footer>
    );
  }
  const socials = [
    { label: 'Instagram', url: g.socialInstagram },
    { label: 'YouTube', url: g.socialYoutube },
    { label: 'X / Twitter', url: g.socialTwitter },
    { label: 'Telegram', url: g.socialTelegram },
  ].filter((s) => s.url && (s.url.startsWith('https://') || s.url.startsWith('http://')));

  return (
    <footer className="border-t-2 border-gold-500/40 bg-[#07231a] pb-24 text-parchment-50/80 md:pb-0">
      <div className="mx-auto max-w-[1320px] px-5 pt-14 pb-10">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.15fr]">
          {/* Col 1: Brand & Mission */}
          <div>
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-gold-400/55 bg-emerald-900/70 text-lg text-gold-300">
                ۞
              </span>
              <div>
                <strong className="font-display block text-lg tracking-wider text-gold-300">
                  {g.siteName}
                </strong>
                <span className="block text-[11px] text-parchment-50/65">{g.tagline}</span>
              </div>
            </Link>
            <p className="mt-4 max-w-sm text-xs leading-relaxed text-parchment-50/75">
              {g.description}
            </p>
            {socials.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {socials.map((s) => (
                  <a
                    key={s.label}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-gold-400/35 bg-white/5 px-3 py-1 text-[11px] font-medium text-gold-200 transition hover:border-gold-300 hover:bg-gold-500/15"
                  >
                    {s.label}
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                ))}
              </div>
            ) : null}
          </div>

          {/* Col 2: Eksplorasi */}
          <div>
            <h3 className="text-[11px] font-bold tracking-[0.14em] text-gold-300 uppercase">
              Eksplorasi Khazanah
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs">
              {EXPLORE_LINKS.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="text-parchment-50/75 transition-colors hover:text-gold-300"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 3: Program & Lembaga */}
          <div>
            <h3 className="text-[11px] font-bold tracking-[0.14em] text-gold-300 uppercase">
              Program &amp; Publikasi
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs">
              {PROGRAM_LINKS.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="text-parchment-50/75 transition-colors hover:text-gold-300"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
            <h3 className="mt-6 text-[11px] font-bold tracking-[0.14em] text-gold-300 uppercase">
              Organisasi
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              {ORG_LINKS.slice(0, 2).map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="text-parchment-50/75 transition-colors hover:text-gold-300"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 4: Contact & Office */}
          <div>
            <h3 className="text-[11px] font-bold tracking-[0.14em] text-gold-300 uppercase">
              Kontak &amp; Sekretariat
            </h3>
            <ul className="mt-4 space-y-3 text-xs text-parchment-50/75">
              {g.officeAddress ? (
                <li className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-300/80" />
                  <span>{g.officeAddress}</span>
                </li>
              ) : null}
              {g.contactEmail ? (
                <li className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-gold-300/80" />
                  <a href={`mailto:${g.contactEmail}`} className="hover:text-gold-300">
                    {g.contactEmail}
                  </a>
                </li>
              ) : null}
              {g.contactPhone ? (
                <li className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-gold-300/80" />
                  <span>{g.contactPhone}</span>
                </li>
              ) : null}
              {g.officeHours ? (
                <li className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 shrink-0 text-gold-300/80" />
                  <span>{g.officeHours}</span>
                </li>
              ) : null}
            </ul>

            <div className="mt-5">
              <Link
                href="/kontributor/daftar"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-gold-400/55 bg-gold-500/12 px-4 text-xs font-semibold text-gold-200 transition hover:bg-gold-400 hover:text-emerald-950"
              >
                Gabung Kontributor →
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Legal Bar */}
      <div className="border-t border-white/10 bg-black/20 pb-[calc(64px+env(safe-area-inset-bottom))] md:pb-0">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-5 py-4 text-[11.5px] text-parchment-50/60">
          <p>
            © {new Date().getFullYear()} {g.copyrightText}. Seluruh hak cipta dilindungi.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/tim" className="hover:text-gold-300">
              Tim
            </Link>
            <Link href="/kontributor/workspace" className="hover:text-gold-300">
              Kontributor
            </Link>
            <Link href="/admin" className="hover:text-gold-300">
              Workspace Admin
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
