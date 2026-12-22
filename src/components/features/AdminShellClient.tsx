'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  Archive,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Palette,
  ScanText,
  Search,
  ShieldCheck,
  UserCircle2,
  X,
} from 'lucide-react';
import { AdminIcon } from '@/components/features/AdminIcon';
import { AppearanceControl } from '@/components/ui/AppearanceControl';
import { CommandPalette } from '@/components/ui/CommandPalette';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { authClient } from '@/lib/auth/client';
import type { AdminMenuTreeNode } from '@/lib/rbac-tree';

interface AdminShellProps {
  menuTree: readonly AdminMenuTreeNode[];
  dataSource: 'database' | 'fallback';
  userName: string;
  roleName: string;
  roleLevel: number;
  twoFactorEnabled: boolean;
  children: React.ReactNode;
}

const SEGMENT_LABELS: Readonly<Record<string, string>> = {
  admin: 'Dashboard',
  posts: 'Artikel & Wacana',
  pages: 'Laman Statis',
  media: 'Media Library',
  ulama: 'Direktori Ulama',
  maktabah: 'Maktabah Kitab',
  digitize: 'Studio Digitalisasi',
  arsip: 'Brankas Arsip',
  inventaris: 'Inventarisasi',
  store: 'Produk Store',
  orders: 'Pesanan Store',
  contributors: 'Kontributor',
  agenda: 'Agenda',
  categories: 'Kategori & Tag',
  team: 'Profil Tim',
  users: 'Manajemen User',
  roles: 'Role & RBAC',
  menus: 'Manajemen Menu',
  'audit-logs': 'Audit Log',
  settings: 'Pengaturan',
  ai: 'AI & Vision OCR',
  profile: 'Profil & MFA',
  new: 'Tambah Baru',
};

export function AdminShellClient({
  menuTree,
  dataSource,
  userName,
  roleName,
  roleLevel,
  twoFactorEnabled,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [closedGroups, setClosedGroups] = useState<ReadonlySet<string>>(new Set());

  function toggleGroup(id: string) {
    setClosedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSignOut(): Promise<void> {
    await authClient.signOut();
    router.push('/login');
    router.refresh();
  }

  const segments = pathname.split('/').filter(Boolean);

  // Full-viewport Studio Tahqiq (/admin/digitize/[id]) renders edge-to-edge without sidebar or admin header
  if (/^\/admin\/digitize\/[^/]+/.test(pathname)) {
    return <>{children}</>;
  }

  const breadcrumbs = segments.map((seg, idx) => ({
    label: SEGMENT_LABELS[seg] ?? (seg.length > 16 ? 'Detail' : seg),
    href: '/' + segments.slice(0, idx + 1).join('/'),
    isLast: idx === segments.length - 1,
  }));

  return (
    <div className="flex min-h-dvh bg-canvas text-fg">
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 bg-emerald-950/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        aria-label="Menu Admin Dinamis"
        className={`fixed inset-y-0 left-0 z-50 flex h-dvh flex-col overflow-hidden border-r border-gold-400/30 bg-gradient-to-b from-emerald-950 to-emerald-900 p-3 text-parchment-50/85 transition-all duration-200 lg:sticky lg:top-0 lg:h-dvh lg:shrink-0 lg:translate-x-0 ${
          mobileOpen ? 'w-[274px] translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'lg:w-[76px]' : 'lg:w-[268px]'}`}
      >
        <div className="mb-3 flex shrink-0 items-center justify-between border-b border-gold-400/25 px-2 pb-4">
          <Link href="/admin" className="flex items-center gap-2.5 overflow-hidden">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-gold-400 bg-emerald-900 text-gold-300">
              ۞
            </span>
            {!collapsed ? (
              <div className="leading-tight whitespace-nowrap">
                <strong className="font-display block text-base text-gold-300">
                  NAHDLATUT TURATS
                </strong>
                <small className="text-[10px] opacity-75">
                  Dynamic RBAC · Lv. {roleLevel}
                </small>
              </div>
            ) : null}
          </Link>
          <button
            type="button"
            aria-label="Tutup sidebar"
            onClick={() => setMobileOpen(false)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-parchment-50 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="sidebar-scroll flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto overscroll-contain pr-1 pb-2">
          {menuTree.map((group) => {
            const hasChildren = group.children.length > 0;
            const isOpen = !closedGroups.has(group.id);

            if (!hasChildren) {
              const active = pathname === group.routePath;
              return (
                <Link
                  key={group.id}
                  href={group.routePath === '#' ? '/admin' : group.routePath}
                  onClick={() => setMobileOpen(false)}
                  title={group.label}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs transition ${
                    collapsed ? 'lg:justify-center' : ''
                  } ${
                    active
                      ? 'bg-gold-400/20 font-semibold text-white'
                      : 'hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <AdminIcon name={group.icon} className="h-4 w-4 shrink-0" />
                  <span className={collapsed ? 'lg:hidden' : ''}>{group.label}</span>
                </Link>
              );
            }

            return (
              <div key={group.id} className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  title={group.label}
                  className={`flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[10.5px] font-bold tracking-wider text-gold-300/90 uppercase transition hover:bg-white/5 ${
                    collapsed ? 'lg:justify-center' : 'justify-between'
                  }`}
                >
                  <span className={collapsed ? 'lg:hidden' : ''}>{group.label}</span>
                  {collapsed ? (
                    <AdminIcon name={group.icon} className="hidden h-4 w-4 lg:block" />
                  ) : (
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${isOpen ? '' : '-rotate-90'}`}
                    />
                  )}
                </button>

                {isOpen || collapsed ? (
                  <div className="space-y-0.5 pl-1">
                    {group.children.map((child) => {
                      const active =
                        child.routePath === '/admin'
                          ? pathname === '/admin'
                          : pathname.startsWith(child.routePath);
                      return (
                        <Link
                          key={child.id}
                          href={child.routePath === '#' ? '/admin' : child.routePath}
                          onClick={() => setMobileOpen(false)}
                          title={child.label}
                          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs transition ${
                            collapsed ? 'lg:justify-center' : ''
                          } ${
                            active
                              ? 'bg-gold-400/20 font-semibold text-white'
                              : 'text-parchment-50/80 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <AdminIcon name={child.icon} className="h-4 w-4 shrink-0" />
                          <span className={collapsed ? 'lg:hidden' : ''}>{child.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
        </nav>

        <div className="mt-2 shrink-0 space-y-1 border-t border-gold-400/20 pt-3 text-xs">
          <Link
            href="/showcase"
            className={`flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-white/10 ${collapsed ? 'lg:justify-center' : ''}`}
          >
            <Palette className="h-3.5 w-3.5 shrink-0 text-gold-300" />
            <span className={collapsed ? 'lg:hidden' : ''}>UI Showcase</span>
          </Link>
          <Link
            href="/"
            className={`flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-white/10 ${collapsed ? 'lg:justify-center' : ''}`}
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            <span className={collapsed ? 'lg:hidden' : ''}>Web Publik</span>
          </Link>
          <button
            type="button"
            onClick={() => setSignOutOpen(true)}
            className={`flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left hover:bg-white/10 ${
              collapsed ? 'lg:justify-center' : ''
            }`}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            <span className={collapsed ? 'lg:hidden' : ''}>Keluar</span>
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[54px] items-center justify-between gap-2 border-b border-line bg-surface-soft/95 px-3 backdrop-blur-lg sm:h-auto sm:gap-3 sm:px-6 sm:py-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              aria-label="Toggle sidebar"
              onClick={() => {
                if (window.innerWidth < 1024) setMobileOpen((v) => !v);
                else setCollapsed((v) => !v);
              }}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-line bg-surface text-fg transition active:scale-95 hover:border-line-strong"
            >
              <Menu className="h-4 w-4" />
            </button>

            <span className="truncate font-serif text-[15px] font-semibold text-fg sm:hidden">
              {breadcrumbs[breadcrumbs.length - 1]?.label ?? 'Dashboard'}
            </span>

            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden h-9 w-full max-w-md cursor-pointer items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 text-xs text-fg-muted transition hover:border-line-strong hover:text-fg sm:flex"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Cari menu, kitab, ulama, atau aksi…</span>
              </span>
              <kbd className="rounded border border-line bg-surface-elevated px-1.5 py-0.5 text-[10px] font-semibold">
                ⌘K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label="Command Palette"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface text-fg sm:hidden"
            >
              <Search className="h-4 w-4" />
            </button>

            <AppearanceControl />
            <ThemeToggle />

            {dataSource === 'fallback' ? (
              <span className="hidden rounded-full border border-line bg-surface-elevated px-2.5 py-1 text-[10.5px] font-semibold text-fg-secondary lg:inline-flex">
                Preview DB
              </span>
            ) : null}

            {/* User Profile Dropdown (modal={false} prevents body scroll-lock jumping sticky sidebar!) */}
            <DropdownMenu.Root modal={false}>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-2.5 text-xs transition hover:border-line-strong outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
                >
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-brand-soft text-brand">
                    <UserCircle2 className="h-4 w-4" />
                  </span>
                  <span className="hidden max-w-[140px] truncate font-semibold text-fg sm:inline">
                    {userName}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-fg-muted" />
                </button>
              </DropdownMenu.Trigger>

              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={8}
                  className="z-[90] w-60 rounded-2xl border border-line bg-surface p-2 text-xs shadow-xl"
                >
                  <div className="mb-1.5 border-b border-line px-2.5 pb-2">
                    <p className="truncate font-semibold text-fg">{userName}</p>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span className="rounded-full bg-accent-gold-soft px-2 py-0.5 text-[10px] font-bold text-[#7d520e] dark:text-gold-300">
                        {roleName} · Lv. {roleLevel}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          twoFactorEnabled
                            ? 'bg-brand-soft text-brand'
                            : 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300'
                        }`}
                      >
                        {twoFactorEnabled ? 'MFA ON' : 'MFA OFF'}
                      </span>
                    </div>
                  </div>

                  <DropdownMenu.Item asChild>
                    <Link
                      href="/admin/profile"
                      className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 font-medium text-fg-secondary outline-none hover:bg-surface-elevated hover:text-fg"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-brand" />
                      Profil &amp; Aktivasi MFA/2FA
                    </Link>
                  </DropdownMenu.Item>
                  <DropdownMenu.Item asChild>
                    <Link
                      href="/showcase"
                      className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 font-medium text-fg-secondary outline-none hover:bg-surface-elevated hover:text-fg"
                    >
                      <Palette className="h-3.5 w-3.5 text-accent-gold" />
                      Living UI Showcase
                    </Link>
                  </DropdownMenu.Item>
                  <DropdownMenu.Item asChild>
                    <Link
                      href="/"
                      className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 font-medium text-fg-secondary outline-none hover:bg-surface-elevated hover:text-fg"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Buka Web Publik
                    </Link>
                  </DropdownMenu.Item>

                  <DropdownMenu.Separator className="my-1.5 h-px bg-line" />

                  <DropdownMenu.Item
                    onSelect={() => setSignOutOpen(true)}
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 font-semibold text-rose-700 outline-none hover:bg-rose-500/10 dark:text-rose-300"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Keluar dari Workspace
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>
        </header>

        {/* Dynamic Breadcrumbs (hidden on compact mobile to save vertical space) */}
        {breadcrumbs.length > 1 ? (
          <nav
            aria-label="Breadcrumb"
            className="hidden flex-wrap items-center gap-1.5 border-b border-line/70 bg-surface-soft/50 px-6 py-2 text-[11px] text-fg-muted sm:flex"
          >
            {breadcrumbs.map((bc, idx) => (
              <span key={bc.href} className="inline-flex items-center gap-1.5">
                {idx > 0 ? <ChevronRight className="h-3 w-3 opacity-50" /> : null}
                {bc.isLast ? (
                  <span className="font-semibold text-fg">{bc.label}</span>
                ) : (
                  <Link href={bc.href} className="hover:text-brand hover:underline">
                    {bc.label}
                  </Link>
                )}
              </span>
            ))}
          </nav>
        ) : null}

        <main className="flex-1 space-y-4 p-3 pb-[calc(82px+env(safe-area-inset-bottom))] sm:space-y-5 sm:p-6 lg:pb-6">
          {children}
        </main>
      </div>

      {/* Native-feel Admin Mobile Bottom Tab Bar */}
      <nav
        aria-label="Navigasi Cepat Admin Mobile"
        className="fixed right-0 bottom-0 left-0 z-30 grid grid-cols-5 border-t border-line/90 bg-surface-soft/95 px-1.5 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom))] backdrop-blur-lg lg:hidden"
      >
        {(
          [
            { href: '/admin', label: 'Beranda', icon: LayoutDashboard, exact: true },
            { href: '/admin/arsip', label: 'Arsip', icon: Archive, exact: false },
            { href: '/admin/posts', label: 'Artikel', icon: FileText, exact: false },
            { href: '/admin/digitize', label: 'OCR', icon: ScanText, exact: false },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] transition active:scale-95 ${
                active ? 'font-bold text-brand' : 'font-medium text-fg-muted'
              }`}
            >
              {active ? (
                <span className="absolute -top-1.5 h-[3px] w-7 rounded-b-full bg-gold-500" />
              ) : null}
              <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.4 : 1.9} />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Buka semua menu admin"
          className="flex min-h-[44px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium text-fg-muted transition active:scale-95"
        >
          <Menu className="h-[19px] w-[19px]" strokeWidth={1.9} />
          <span>Menu</span>
        </button>
      </nav>

      <CommandPalette mode="admin" open={cmdOpen} onOpenChange={setCmdOpen} />

      <ConfirmDialog
        open={signOutOpen}
        onOpenChange={setSignOutOpen}
        tone="warning"
        title="Keluar dari Admin Workspace?"
        description="Sesi perangkat ini akan diakhiri. Anda perlu masuk ulang (beserta kode 2FA jika aktif) untuk mengakses panel admin."
        confirmLabel="Ya, Keluar"
        onConfirm={handleSignOut}
      />
    </div>
  );
}
