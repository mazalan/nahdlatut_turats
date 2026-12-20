'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronDown, LogOut, Menu, Search, X } from 'lucide-react';
import { useState } from 'react';
import { AdminIcon } from '@/components/features/AdminIcon';
import { CommandPalette } from '@/components/ui/CommandPalette';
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
  const [closedGroups, setClosedGroups] = useState<ReadonlySet<string>>(new Set());

  function toggleGroup(id: string) {
    setClosedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSignOut() {
    await authClient.signOut();
    router.push('/login');
  }

  return (
    <div className="flex min-h-screen bg-canvas text-fg">
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 bg-emerald-950/55 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        aria-label="Menu Admin Dinamis"
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-gold-400/35 bg-gradient-to-b from-emerald-950 to-emerald-900 p-3 text-parchment-50/85 transition-all duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          mobileOpen ? 'w-[274px] translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'lg:w-[76px]' : 'lg:w-[268px]'}`}
      >
        <div className="mb-3 flex items-center justify-between border-b border-gold-400/25 px-2 pb-4">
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

        <nav className="flex flex-1 flex-col gap-1.5 overflow-y-auto pr-0.5">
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
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[10.5px] font-bold tracking-wider text-gold-300/90 uppercase transition hover:bg-white/5 ${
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

        <div className="mt-3 space-y-1 border-t border-gold-400/20 pt-3 text-xs">
          <Link
            href="/"
            className={`block rounded-lg px-3 py-2 hover:bg-white/10 ${collapsed ? 'lg:text-center' : ''}`}
          >
            {collapsed ? '←' : '← Web Publik'}
          </Link>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left hover:bg-white/10 ${
              collapsed ? 'lg:justify-center' : ''
            }`}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            <span className={collapsed ? 'lg:hidden' : ''}>Keluar</span>
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-surface-soft/95 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              aria-label="Toggle sidebar"
              onClick={() => {
                if (window.innerWidth < 1024) setMobileOpen((v) => !v);
                else setCollapsed((v) => !v);
              }}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-line bg-surface text-fg hover:border-line-strong"
            >
              <Menu className="h-4 w-4" />
            </button>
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
            <ThemeToggle />
            <span className="hidden rounded-full border border-line-strong/50 bg-accent-gold-soft px-3 py-1 text-[11px] font-bold text-[#6f490b] dark:text-gold-300 sm:inline-flex">
              {userName} · {roleName}
            </span>
            <span
              className={`hidden rounded-full px-2.5 py-1 text-[10.5px] font-bold md:inline-flex ${
                twoFactorEnabled
                  ? 'bg-brand-soft text-[#0e5138] dark:text-[#6fd9b6]'
                  : 'bg-surface-elevated text-fg-muted'
              }`}
            >
              {twoFactorEnabled ? '● MFA Aktif' : 'MFA Belum Aktif'}
            </span>
            {dataSource === 'fallback' ? (
              <span className="rounded-full border border-line bg-surface-elevated px-2.5 py-1 text-[10.5px] font-semibold text-fg-secondary">
                Preview Mode
              </span>
            ) : null}
          </div>
        </header>

        <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} />

        <main className="flex-1 space-y-5 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
