'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Command } from 'cmdk';
import * as Dialog from '@radix-ui/react-dialog';
import {
  BookOpen,
  FileText,
  KeyRound,
  LayoutDashboard,
  ListTree,
  Palette,
  ScanText,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';

export interface CommandItemDef {
  id: string;
  label: string;
  hint?: string;
  href: string;
  group: 'Admin Workspace' | 'Publik & Khazanah' | 'Design & Utilitas';
  icon?: React.ReactNode;
}

export const DEFAULT_COMMAND_ITEMS: readonly CommandItemDef[] = [
  { id: 'c-dash', label: 'Dashboard Admin', hint: '/admin', href: '/admin', group: 'Admin Workspace', icon: <LayoutDashboard className="h-4 w-4" /> },
  { id: 'c-posts', label: 'Artikel, Berita & Resensi', hint: '/admin/posts', href: '/admin/posts', group: 'Admin Workspace', icon: <FileText className="h-4 w-4" /> },
  { id: 'c-pages', label: 'Laman Statis CMS', hint: '/admin/pages', href: '/admin/pages', group: 'Admin Workspace', icon: <FileText className="h-4 w-4" /> },
  { id: 'c-media', label: 'Media Library R2', hint: '/admin/media', href: '/admin/media', group: 'Admin Workspace', icon: <Sparkles className="h-4 w-4" /> },
  { id: 'c-ulama', label: 'Kelola Direktori Ulama', hint: '/admin/ulama', href: '/admin/ulama', group: 'Admin Workspace', icon: <Users className="h-4 w-4" /> },
  { id: 'c-maktabah', label: 'Kelola Maktabah Kitab', hint: '/admin/maktabah', href: '/admin/maktabah', group: 'Admin Workspace', icon: <BookOpen className="h-4 w-4" /> },
  { id: 'c-digitize', label: 'Studio Digitalisasi Kitab', hint: '/admin/digitize', href: '/admin/digitize', group: 'Admin Workspace', icon: <ScanText className="h-4 w-4" /> },
  { id: 'c-users', label: 'Manajemen User', hint: '/admin/users', href: '/admin/users', group: 'Admin Workspace', icon: <Users className="h-4 w-4" /> },
  { id: 'c-roles', label: 'Role & Matriks RBAC', hint: '/admin/roles', href: '/admin/roles', group: 'Admin Workspace', icon: <ShieldCheck className="h-4 w-4" /> },
  { id: 'c-menus', label: 'Manajemen Menu Dinamis', hint: '/admin/menus', href: '/admin/menus', group: 'Admin Workspace', icon: <ListTree className="h-4 w-4" /> },
  { id: 'c-audit', label: 'Audit Log Keamanan', hint: '/admin/audit-logs', href: '/admin/audit-logs', group: 'Admin Workspace', icon: <KeyRound className="h-4 w-4" /> },
  { id: 'c-profile', label: 'Profil & Aktivasi MFA/2FA', hint: '/admin/profile', href: '/admin/profile', group: 'Admin Workspace', icon: <ShieldCheck className="h-4 w-4" /> },
  { id: 'c-ai', label: 'Pengaturan AI & Vision OCR', hint: '/admin/settings/ai', href: '/admin/settings/ai', group: 'Admin Workspace', icon: <Settings className="h-4 w-4" /> },

  { id: 'p-home', label: 'Beranda Utama', hint: '/', href: '/', group: 'Publik & Khazanah', icon: <BookOpen className="h-4 w-4" /> },
  { id: 'p-kitab', label: 'Maktabah Kitab Online (8.6k)', hint: '/kitab', href: '/kitab', group: 'Publik & Khazanah', icon: <BookOpen className="h-4 w-4" /> },
  { id: 'p-ulama', label: 'Direktori & Indeks Ulama', hint: '/ulama/indeks', href: '/ulama/indeks', group: 'Publik & Khazanah', icon: <Users className="h-4 w-4" /> },
  { id: 'p-pustaka', label: 'Pustaka Digital', hint: '/pustaka', href: '/pustaka', group: 'Publik & Khazanah', icon: <ScrollText className="h-4 w-4" /> },
  { id: 'p-inv', label: 'Inventaris Turats', hint: '/inventaris', href: '/inventaris', group: 'Publik & Khazanah', icon: <ScrollText className="h-4 w-4" /> },
  { id: 'p-store', label: 'Turats Store', hint: '/store', href: '/store', group: 'Publik & Khazanah', icon: <Sparkles className="h-4 w-4" /> },

  { id: 'u-showcase', label: 'Living UI & Layout Showcase', hint: '/showcase', href: '/showcase', group: 'Design & Utilitas', icon: <Palette className="h-4 w-4" /> },
];

export function CommandPalette({
  open,
  onOpenChange,
  items = DEFAULT_COMMAND_ITEMS,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items?: readonly CommandItemDef[];
}) {
  const router = useRouter();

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

  const groups = Array.from(new Set(items.map((i) => i.group)));

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[110] bg-emerald-950/60 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed top-[16vh] left-1/2 z-[111] w-[min(580px,92vw)] -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-surface text-fg shadow-2xl outline-none">
          <Dialog.Title className="sr-only">Command Palette Navigasi Cepat</Dialog.Title>
          <Command label="Command Palette" className="flex flex-col">
            <div className="flex items-center gap-2.5 border-b border-line px-4">
              <Search className="h-4 w-4 shrink-0 text-fg-muted" />
              <Command.Input
                autoFocus
                placeholder="Ketik nama menu, halaman, atau aksi…"
                className="h-12 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-fg-muted"
              />
              <kbd className="rounded border border-line bg-surface-elevated px-1.5 py-0.5 text-[10px] font-semibold text-fg-muted">
                ESC
              </kbd>
            </div>

            <Command.List className="max-h-[55vh] overflow-y-auto p-2">
              <Command.Empty className="py-10 text-center text-xs text-fg-muted">
                Tidak ada hasil yang cocok.
              </Command.Empty>

              {groups.map((group) => (
                <Command.Group
                  key={group}
                  heading={group}
                  className="mb-1 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10.5px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-accent-gold [&_[cmdk-group-heading]]:uppercase"
                >
                  {items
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
                          <span className="shrink-0 font-mono text-[10.5px] opacity-65">
                            {item.hint}
                          </span>
                        ) : null}
                      </Command.Item>
                    ))}
                </Command.Group>
              ))}
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
