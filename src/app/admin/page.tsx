import type { Metadata } from 'next';
import Link from 'next/link';
import { getAdminUsers, getRbacWorkspaceData, getRecentAuditLogs } from '@/lib/dal/rbac';

export const metadata: Metadata = {
  title: 'Admin Dashboard Multi-User RBAC',
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const [rbac, usersResult, logsResult] = await Promise.all([
    getRbacWorkspaceData(),
    getAdminUsers(10),
    getRecentAuditLogs(5),
  ]);

  const parentCount = rbac.menus.filter((m) => m.parentId === null).length;
  const childCount = rbac.menus.filter((m) => m.parentId !== null).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-parchment-300 pb-4">
        <div>
          <p className="text-[11px] font-bold tracking-wider text-gold-600 uppercase">
            Admin Workspace · Dynamic RBAC
          </p>
          <h1 className="font-serif text-2xl font-semibold text-emerald-950 sm:text-3xl">
            Dashboard Ringkasan
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="rounded-full bg-emerald-soft px-3 py-1 text-[11px] font-bold text-[#0e5138]">
            ● Source: {rbac.source === 'database' ? 'PostgreSQL Live' : 'Seed Preview'}
          </span>
          <span className="rounded-full bg-gold-soft px-3 py-1 text-[11px] font-bold text-[#8a5a10]">
            OWASP Baseline Aktif
          </span>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { k: 'Role Terdaftar', v: String(rbac.roles.length), s: 'Hierarki level 1–100', href: '/admin/roles' },
          { k: 'Struktur Menu', v: `${parentCount} / ${childCount}`, s: 'Parent / Child dinamis', href: '/admin/menus' },
          { k: 'Pengguna Aktif', v: String(usersResult.users.length), s: 'Multi-role + status MFA', href: '/admin/users' },
          { k: 'Event Audit Log', v: String(logsResult.logs.length), s: 'Log keamanan terbaru', href: '/admin/audit-logs' },
        ].map((stat) => (
          <Link
            key={stat.k}
            href={stat.href}
            className="rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm transition hover:border-gold-400"
          >
            <p className="text-[11px] font-bold tracking-wider text-gold-600 uppercase">{stat.k}</p>
            <strong className="font-serif mt-1 block text-3xl text-emerald-900">{stat.v}</strong>
            <span className="text-xs text-ink-500">{stat.s}</span>
          </Link>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-gold-400 bg-parchment-50 p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-emerald-950">
              Hierarki Role RBAC
            </h2>
            <Link href="/admin/roles" className="text-xs font-bold text-emerald-900 hover:underline">
              Kelola Matriks →
            </Link>
          </div>
          <div className="space-y-2">
            {rbac.roles.map((role) => (
              <div
                key={role.id}
                className="flex items-center justify-between rounded-xl border border-parchment-200 bg-parchment-100 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <strong className="text-emerald-950">{role.name}</strong>
                  <p className="text-[11px] text-ink-500">{role.description}</p>
                </div>
                <span className="shrink-0 rounded-full bg-emerald-900 px-2.5 py-0.5 text-[10.5px] font-bold text-parchment-50">
                  Lv. {role.level}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-emerald-950">
              Audit Log Keamanan Terbaru
            </h2>
            <Link
              href="/admin/audit-logs"
              className="text-xs font-bold text-emerald-900 hover:underline"
            >
              Lihat Semua →
            </Link>
          </div>
          <div className="space-y-2 text-xs">
            {logsResult.logs.map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-parchment-200 bg-parchment-100 px-3.5 py-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-emerald-950">{log.action}</strong>
                  <span className="text-[10.5px] text-ink-500">
                    {new Date(log.createdAt).toLocaleString('id-ID')}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-ink-600">
                  {log.actorName} · {log.metadata ?? log.targetType}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
