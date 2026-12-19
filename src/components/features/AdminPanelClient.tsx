'use client';

import Link from 'next/link';
import {
  BookOpen,
  FileText,
  LayoutDashboard,
  Menu,
  ShieldCheck,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';

type AdminView = 'overview' | 'users' | 'content' | 'inventory' | 'orders' | 'security';

const MENU_ITEMS: readonly {
  id: AdminView;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: string;
}[] = [
  { id: 'overview', label: 'Dashboard Ringkasan', icon: LayoutDashboard },
  { id: 'users', label: 'Pengguna & RBAC', icon: Users, badge: '5' },
  { id: 'content', label: 'Konten Wacana', icon: FileText },
  { id: 'inventory', label: 'Inventarisasi', icon: BookOpen, badge: '14' },
  { id: 'orders', label: 'Pesanan Store', icon: ShoppingBag, badge: '6' },
  { id: 'security', label: 'Audit Log & Keamanan', icon: ShieldCheck },
];

const VIEW_TITLES: Readonly<Record<AdminView, string>> = {
  overview: 'Dashboard Ringkasan',
  users: 'Manajemen Pengguna & RBAC',
  content: 'Konten Wacana & Redaksi',
  inventory: 'Inventarisasi & Kodikologi',
  orders: 'Pesanan Turats Store',
  security: 'Audit Log & Keamanan Sistem',
};

export function AdminPanelClient() {
  const [view, setView] = useState<AdminView>('overview');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [role, setRole] = useState('Super Admin');

  function handleSelect(next: AdminView) {
    setView(next);
    setMobileOpen(false);
  }

  return (
    <div className="flex min-h-screen bg-parchment-100">
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 bg-emerald-950/55 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        aria-label="Menu Admin"
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-gold-400/35 bg-gradient-to-b from-emerald-950 to-emerald-900 p-3 text-parchment-50/85 transition-all duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0 w-[270px]' : '-translate-x-full'
        } ${collapsed ? 'lg:w-[76px]' : 'lg:w-[264px]'}`}
      >
        <div className="mb-3 flex items-center justify-between border-b border-gold-400/25 px-2 pb-4">
          <Link href="/" className="flex items-center gap-2.5 overflow-hidden">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-gold-400 bg-emerald-900 text-gold-300">
              ۞
            </span>
            {!collapsed ? (
              <div className="leading-tight whitespace-nowrap">
                <strong className="font-display block text-base text-gold-300">
                  NAHDLATUT TURATS
                </strong>
                <small className="text-[10px] opacity-75">Admin Panel · RBAC</small>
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

        <nav className="flex flex-1 flex-col gap-1">
          {MENU_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs transition ${
                  collapsed ? 'lg:justify-center' : ''
                } ${
                  active
                    ? 'bg-gold-400/20 font-semibold text-white'
                    : 'hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className={collapsed ? 'lg:hidden' : ''}>{item.label}</span>
                {item.badge && !collapsed ? (
                  <span className="ml-auto rounded-full bg-gold-soft px-2 py-0.5 text-[10px] font-bold text-[#8a5a10]">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="mt-4 space-y-1 border-t border-gold-400/20 pt-3 text-xs">
          <Link
            href="/login"
            className={`block rounded-lg px-3 py-2 hover:bg-white/10 ${collapsed ? 'lg:text-center' : ''}`}
          >
            {collapsed ? '2FA' : 'Login / 2FA Preview'}
          </Link>
          <Link
            href="/"
            className={`block rounded-lg px-3 py-2 hover:bg-white/10 ${collapsed ? 'lg:text-center' : ''}`}
          >
            {collapsed ? '←' : '← Kembali ke Web Publik'}
          </Link>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-parchment-300 bg-parchment-50/95 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              aria-label="Toggle sidebar"
              onClick={() => {
                if (window.innerWidth < 1024) setMobileOpen((v) => !v);
                else setCollapsed((v) => !v);
              }}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-parchment-300 bg-parchment-100 text-emerald-900 hover:border-gold-500"
            >
              <Menu className="h-4 w-4" />
            </button>
            <input
              type="search"
              placeholder="Cari naskah, ulama, user, atau audit log..."
              className="hidden h-9 w-full max-w-md rounded-lg border border-parchment-300 bg-parchment-100 px-3 text-xs sm:block"
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              aria-label="Simulasi Role"
              className="h-9 rounded-lg border border-gold-500 bg-gold-soft px-2.5 text-xs font-bold text-[#6f490b]"
            >
              <option>Super Admin</option>
              <option>Editor Wacana</option>
              <option>Pustakawan</option>
              <option>Admin Store</option>
              <option>Kontributor</option>
            </select>
            <Link
              href="/"
              className="hidden h-9 items-center rounded-full border border-parchment-300 px-3.5 text-xs font-semibold text-emerald-900 sm:inline-flex"
            >
              Web Publik
            </Link>
          </div>
        </header>

        <main className="flex-1 space-y-5 p-4 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-parchment-300 pb-4">
            <div>
              <p className="text-[11px] font-bold tracking-wider text-gold-600 uppercase">
                Admin Workspace · Role: {role}
              </p>
              <h1 className="font-serif text-2xl font-semibold text-emerald-950 sm:text-3xl">
                {VIEW_TITLES[view]}
              </h1>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full bg-emerald-soft px-3 py-1 text-[11px] font-bold text-[#0e5138]">
                ● MFA/2FA Aktif
              </span>
              <span className="rounded-full bg-gold-soft px-3 py-1 text-[11px] font-bold text-[#8a5a10]">
                Proteksi OWASP Baseline
              </span>
            </div>
          </div>

          {view === 'overview' ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { k: 'Total Manuskrip', v: '12,458', s: '+142 pekan ini' },
                { k: 'Direktori Ulama', v: '1,824', s: '34 Provinsi' },
                { k: 'Antrean Kurasi', v: '24', s: '14 naskah · 10 wacana' },
                { k: 'Penjualan Store', v: 'Rp 42.8 Jt', s: '+18% bulan ini' },
              ].map((stat) => (
                <div
                  key={stat.k}
                  className="rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm"
                >
                  <p className="text-[11px] font-bold tracking-wider text-gold-600 uppercase">
                    {stat.k}
                  </p>
                  <strong className="font-serif mt-1 block text-3xl text-emerald-900">
                    {stat.v}
                  </strong>
                  <span className="text-xs text-ink-500">{stat.s}</span>
                </div>
              ))}
            </div>
          ) : null}

          {view === 'users' ? (
            <div className="overflow-x-auto rounded-2xl border border-gold-400 bg-parchment-50 p-5 shadow-sm">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-parchment-300 bg-parchment-100">
                    <th className="p-3">Nama</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">Role RBAC</th>
                    <th className="p-3">MFA/2FA</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['Dr. KH. Ahmad Fauzi', 'fauzi@nahdlatutturats.id', 'Super Admin', 'Aktif'],
                    ['Nyai Hindun Anisah', 'hindun@nahdlatutturats.id', 'Editor', 'Aktif'],
                    ['Ust. Muhammad Hamdan', 'hamdan@nahdlatutturats.id', 'Pustakawan', 'Aktif'],
                    ['Rizky Hidayat', 'store@nahdlatutturats.id', 'Admin Store', 'Wajib Setup'],
                  ].map(([n, e, r, m]) => (
                    <tr key={e} className="border-b border-parchment-200">
                      <td className="p-3 font-bold">{n}</td>
                      <td className="p-3 text-ink-500">{e}</td>
                      <td className="p-3">
                        <span className="rounded-full bg-emerald-900 px-2.5 py-0.5 text-[10.5px] font-bold text-parchment-50">
                          {r}
                        </span>
                      </td>
                      <td className="p-3">{m}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {view === 'content' || view === 'inventory' || view === 'orders' ? (
            <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-6 text-sm text-ink-700 shadow-sm">
              Modul <strong>{VIEW_TITLES[view]}</strong> siap disambungkan ke Server Actions +
              Drizzle ORM (`requirePermission` server-side DAL).
            </div>
          ) : null}

          {view === 'security' ? (
            <div className="grid gap-4 md:grid-cols-3">
              {[
                ['✓ RBAC Backend-Enforced', 'Setiap mutasi memverifikasi role & kepemilikan di DAL server-only.'],
                ['✓ Upload Hardening', 'Presigned Cloudflare R2, cek MIME + magic bytes, rename UUID.'],
                ['✓ OWASP Top 10 Baseline', 'CSP, HSTS, Zod allow-list, sanitasi XSS, Redis rate limit, audit log.'],
              ].map(([title, desc]) => (
                <div
                  key={title}
                  className="rounded-2xl border border-parchment-300 bg-parchment-50 p-5 text-xs shadow-sm"
                >
                  <strong className="mb-1 block text-emerald-950">{title}</strong>
                  <p className="text-ink-500">{desc}</p>
                </div>
              ))}
            </div>
          ) : null}
        </main>
      </div>
    </div>
  );
}
