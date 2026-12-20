'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Command } from 'cmdk';
import * as Dialog from '@radix-ui/react-dialog';
import {
  BookOpen,
  CalendarDays,
  FileText,
  KeyRound,
  LayoutDashboard,
  ListTree,
  Loader2,
  Package,
  Palette,
  ScanText,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  UserPlus,
  Users,
} from 'lucide-react';
import type { PublicSearchResult } from '@/app/api/search/route';

export interface CommandItemDef {
  id: string;
  label: string;
  hint?: string;
  href: string;
  group: 'Admin Workspace' | 'Publik & Khazanah' | 'Design & Utilitas';
  icon?: React.ReactNode;
}

export const PUBLIC_NAV_ITEMS: readonly CommandItemDef[] = [
  { id: 'p-kitab', label: 'Maktabah Kitab Online (7.900+)', hint: '/kitab', href: '/kitab', group: 'Publik & Khazanah', icon: <BookOpen className="h-4 w-4" /> },
  { id: 'p-wacana', label: 'Wacana, Berita & Resensi Kitab', hint: '/wacana', href: '/wacana', group: 'Publik & Khazanah', icon: <FileText className="h-4 w-4" /> },
  { id: 'p-ulama', label: 'Direktori Ulama Nusantara', hint: '/ulama', href: '/ulama', group: 'Publik & Khazanah', icon: <Users className="h-4 w-4" /> },
  { id: 'p-ulama-idx', label: 'Indeks Ulama (A–Z & أ–ي)', hint: '/ulama/indeks', href: '/ulama/indeks', group: 'Publik & Khazanah', icon: <Users className="h-4 w-4" /> },
  { id: 'p-sanad', label: 'Peta Jaringan Sanad', hint: '/peta-sanad', href: '/peta-sanad', group: 'Publik & Khazanah', icon: <ScrollText className="h-4 w-4" /> },
  { id: 'p-pustaka', label: 'Pustaka Digital & Manuskrip', hint: '/pustaka', href: '/pustaka', group: 'Publik & Khazanah', icon: <ScrollText className="h-4 w-4" /> },
  { id: 'p-inv', label: 'Inventarisasi Kodikologi', hint: '/inventaris', href: '/inventaris', group: 'Publik & Khazanah', icon: <ScrollText className="h-4 w-4" /> },
  { id: 'p-center', label: 'Turats Center', hint: '/turats-center', href: '/turats-center', group: 'Publik & Khazanah', icon: <Sparkles className="h-4 w-4" /> },
  { id: 'p-agenda', label: 'Agenda, Kajian & Workshop', hint: '/agenda', href: '/agenda', group: 'Publik & Khazanah', icon: <CalendarDays className="h-4 w-4" /> },
  { id: 'p-store', label: 'Turats Store', hint: '/store', href: '/store', group: 'Publik & Khazanah', icon: <ShoppingBag className="h-4 w-4" /> },
  { id: 'p-tim', label: 'Profil Tim Nahdlatut Turats', hint: '/tim', href: '/tim', group: 'Publik & Khazanah', icon: <Users className="h-4 w-4" /> },
  { id: 'p-contrib', label: 'Daftar Kontributor', hint: '/kontributor/daftar', href: '/kontributor/daftar', group: 'Publik & Khazanah', icon: <UserPlus className="h-4 w-4" /> },
];

export const ADMIN_COMMAND_ITEMS: readonly CommandItemDef[] = [
  { id: 'c-dash', label: 'Dashboard Admin', hint: '/admin', href: '/admin', group: 'Admin Workspace', icon: <LayoutDashboard className="h-4 w-4" /> },
  { id: 'c-posts', label: 'Artikel, Berita & Resensi', hint: '/admin/posts', href: '/admin/posts', group: 'Admin Workspace', icon: <FileText className="h-4 w-4" /> },
  { id: 'c-pages', label: 'Laman Statis CMS', hint: '/admin/pages', href: '/admin/pages', group: 'Admin Workspace', icon: <FileText className="h-4 w-4" /> },
  { id: 'c-cat', label: 'Kategori & Tag', hint: '/admin/categories', href: '/admin/categories', group: 'Admin Workspace', icon: <Tag className="h-4 w-4" /> },
  { id: 'c-contrib', label: 'Pendaftaran Kontributor', hint: '/admin/contributors', href: '/admin/contributors', group: 'Admin Workspace', icon: <UserPlus className="h-4 w-4" /> },
  { id: 'c-team', label: 'Profil Tim', hint: '/admin/team', href: '/admin/team', group: 'Admin Workspace', icon: <Users className="h-4 w-4" /> },
  { id: 'c-media', label: 'Media Library R2', hint: '/admin/media', href: '/admin/media', group: 'Admin Workspace', icon: <Sparkles className="h-4 w-4" /> },
  { id: 'c-ulama', label: 'Kelola Direktori Ulama', hint: '/admin/ulama', href: '/admin/ulama', group: 'Admin Workspace', icon: <Users className="h-4 w-4" /> },
  { id: 'c-maktabah', label: 'Kelola Maktabah Kitab', hint: '/admin/maktabah', href: '/admin/maktabah', group: 'Admin Workspace', icon: <BookOpen className="h-4 w-4" /> },
  { id: 'c-digitize', label: 'Studio Digitalisasi Kitab', hint: '/admin/digitize', href: '/admin/digitize', group: 'Admin Workspace', icon: <ScanText className="h-4 w-4" /> },
  { id: 'c-inv', label: 'Inventarisasi Manuskrip', hint: '/admin/inventaris', href: '/admin/inventaris', group: 'Admin Workspace', icon: <ScrollText className="h-4 w-4" /> },
  { id: 'c-agenda', label: 'Agenda & Turats Center', hint: '/admin/agenda', href: '/admin/agenda', group: 'Admin Workspace', icon: <CalendarDays className="h-4 w-4" /> },
  { id: 'c-store', label: 'Produk Store', hint: '/admin/store', href: '/admin/store', group: 'Admin Workspace', icon: <Package className="h-4 w-4" /> },
  { id: 'c-orders', label: 'Pesanan Store', hint: '/admin/orders', href: '/admin/orders', group: 'Admin Workspace', icon: <ShoppingBag className="h-4 w-4" /> },
  { id: 'c-users', label: 'Manajemen User', hint: '/admin/users', href: '/admin/users', group: 'Admin Workspace', icon: <Users className="h-4 w-4" /> },
  { id: 'c-roles', label: 'Role & Matriks RBAC', hint: '/admin/roles', href: '/admin/roles', group: 'Admin Workspace', icon: <ShieldCheck className="h-4 w-4" /> },
  { id: 'c-menus', label: 'Manajemen Menu Dinamis', hint: '/admin/menus', href: '/admin/menus', group: 'Admin Workspace', icon: <ListTree className="h-4 w-4" /> },
  { id: 'c-audit', label: 'Audit Log Keamanan', hint: '/admin/audit-logs', href: '/admin/audit-logs', group: 'Admin Workspace', icon: <KeyRound className="h-4 w-4" /> },
  { id: 'c-profile', label: 'Profil & Aktivasi MFA/2FA', hint: '/admin/profile', href: '/admin/profile', group: 'Admin Workspace', icon: <ShieldCheck className="h-4 w-4" /> },
  { id: 'c-ai', label: 'Pengaturan AI & Vision OCR', hint: '/admin/settings/ai', href: '/admin/settings/ai', group: 'Admin Workspace', icon: <Settings className="h-4 w-4" /> },
  ...PUBLIC_NAV_ITEMS,
  { id: 'u-showcase', label: 'Living UI & Layout Showcase', hint: '/showcase', href: '/showcase', group: 'Design & Utilitas', icon: <Palette className="h-4 w-4" /> },
];

export const DEFAULT_COMMAND_ITEMS: readonly CommandItemDef[] = PUBLIC_NAV_ITEMS;

const RESULT_BADGE: Readonly<Record<PublicSearchResult['type'], string>> = {
  kitab: 'Kitab',
  artikel: 'Wacana',
  ulama: 'Ulama',
  manuskrip: 'Manuskrip',
};

export function CommandPalette({
  open,
  onOpenChange,
  mode = 'public',
  items,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode?: 'public' | 'admin';
  items?: readonly CommandItemDef[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [liveResults, setLiveResults] = useState<PublicSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const staticItems = items ?? (mode === 'admin' ? ADMIN_COMMAND_ITEMS : PUBLIC_NAV_ITEMS);
  const groups = Array.from(new Set(staticItems.map((i) => i.group)));

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent): void {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onOpenChange, open]);

  // Live PostgreSQL content & kitab search (debounced)
  useEffect(() => {
    const trimmed = search.trim();
    if (!open || trimmed.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSearching(true);
      fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, { signal: controller.signal })
        .then((res) => (res.ok ? (res.json() as Promise<{ results?: PublicSearchResult[] }>) : null))
        .then((data) => {
          setLiveResults(Array.isArray(data?.results) ? data.results : []);
        })
        .catch(() => {
          // Ignore aborted/transient network errors cleanly.
        })
        .finally(() => {
          setSearching(false);
        });
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, search]);

  const showLiveResults = search.trim().length >= 2 && liveResults.length > 0;

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setSearch('');
          setLiveResults([]);
          setSearching(false);
        }
        onOpenChange(next);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[110] bg-emerald-950/60 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed top-[12vh] left-1/2 z-[111] w-[min(600px,92vw)] -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-surface text-fg shadow-2xl outline-none">
          <Dialog.Title className="sr-only">
            {mode === 'admin' ? 'Command Palette Admin' : 'Pencarian Kitab & Konten Turats'}
          </Dialog.Title>
          <Command label="Pencarian Cepat" shouldFilter={!showLiveResults} className="flex flex-col">
            <div className="flex items-center gap-2.5 border-b border-line px-4">
              {searching ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-brand" />
              ) : (
                <Search className="h-4 w-4 shrink-0 text-fg-muted" />
              )}
              <Command.Input
                autoFocus
                value={search}
                onValueChange={(val) => {
                  setSearch(val);
                  if (val.trim().length < 2) {
                    setLiveResults([]);
                    setSearching(false);
                  }
                }}
                placeholder={
                  mode === 'admin'
                    ? 'Cari menu admin, kitab, atau artikel…'
                    : 'Cari judul kitab Arab/Latin, ulama, wacana, atau naskah…'
                }
                className="h-12 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-fg-muted"
              />
              <kbd className="rounded border border-line bg-surface-elevated px-1.5 py-0.5 text-[10px] font-semibold text-fg-muted">
                ESC
              </kbd>
            </div>

            <Command.List className="sidebar-scroll max-h-[58vh] overflow-y-auto p-2">
              <Command.Empty className="py-10 text-center text-xs text-fg-muted">
                {searching
                  ? 'Mencari di khazanah Nahdlatut Turats…'
                  : 'Tidak ada hasil yang cocok. Coba kata kunci lain atau tekan Enter.'}
              </Command.Empty>

              {showLiveResults ? (
                <Command.Group
                  heading="Hasil Khazanah & Konten"
                  className="mb-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10.5px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-accent-gold [&_[cmdk-group-heading]]:uppercase"
                >
                  {liveResults.map((res) => (
                    <Command.Item
                      key={res.id}
                      value={`${res.title} ${res.subtitle} ${res.type}`}
                      onSelect={() => {
                        onOpenChange(false);
                        router.push(res.href);
                      }}
                      className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-xs text-fg-secondary outline-none transition data-[selected=true]:bg-brand-soft data-[selected=true]:text-brand"
                    >
                      <div className="min-w-0 flex-1">
                        <p
                          lang={res.isArabic ? 'ar' : undefined}
                          dir={res.isArabic ? 'rtl' : undefined}
                          className={`truncate font-semibold text-fg ${
                            res.isArabic ? 'font-arab text-right text-base leading-snug' : ''
                          }`}
                        >
                          {res.title}
                        </p>
                        <p className="truncate text-[11px] text-fg-muted">{res.subtitle}</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-surface-elevated px-2 py-0.5 text-[10px] font-semibold text-fg-secondary">
                        {RESULT_BADGE[res.type]}
                      </span>
                    </Command.Item>
                  ))}
                </Command.Group>
              ) : null}

              {mode === 'public' && search.trim().length >= 2 ? (
                <Command.Item
                  value={`cari-semua-kitab-${search}`}
                  onSelect={() => {
                    const q = encodeURIComponent(search.trim());
                    onOpenChange(false);
                    router.push(`/kitab?q=${q}`);
                  }}
                  className="mb-2 flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-line px-3 py-2.5 text-xs font-semibold text-brand outline-none transition data-[selected=true]:bg-brand-soft"
                >
                  <span className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4" />
                    Buka Maktabah untuk “{search.trim()}”
                  </span>
                  <span className="text-[11px]">Enter →</span>
                </Command.Item>
              ) : null}

              {!showLiveResults
                ? groups.map((group) => (
                    <Command.Group
                      key={group}
                      heading={group}
                      className="mb-1 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10.5px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-accent-gold [&_[cmdk-group-heading]]:uppercase"
                    >
                      {staticItems
                        .filter((i) => i.group === group)
                        .map((item) => (
                          <Command.Item
                            key={item.id}
                            value={`${item.label} ${item.hint ?? ''} ${item.group}`}
                            onSelect={() => {
                              onOpenChange(false);
                              router.push(item.href);
                            }}
                            className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-xs text-fg-secondary outline-none transition data-[selected=true]:bg-brand-soft data-[selected=true]:text-brand"
                          >
                            <span className="flex min-w-0 items-center gap-2.5 font-medium">
                              {item.icon}
                              <span className="truncate">{item.label}</span>
                            </span>
                            {item.hint ? (
                              <span className="hidden shrink-0 font-mono text-[10.5px] opacity-65 sm:inline">
                                {item.hint}
                              </span>
                            ) : null}
                          </Command.Item>
                        ))}
                    </Command.Group>
                  ))
                : null}
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
