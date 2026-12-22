import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  BookOpen,
  FileText,
  ScanText,
  ScrollText,
  ShieldAlert,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { DashboardChartsClient } from '@/components/features/DashboardChartsLoader';
import { Badge } from '@/components/ui/Badge';
import { StatCard } from '@/components/ui/Display';
import { getExecutiveDashboardMetrics } from '@/lib/dal/dashboard';
import {
  checkMenuPageAccess,
  getRbacWorkspaceData,
  getRecentAuditLogs,
  hasMenuPermission,
} from '@/lib/dal/rbac';
import { formatRupiah } from '@/lib/format';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Executive Dashboard Admin',
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  // Every admin page guards itself: layouts and pages render in parallel, so relying on
  // the layout alone would still stream this page's data to an unauthorized session.
  const access = await checkMenuPageAccess('dashboard');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Dashboard" roleName={access.ctx.roleName} />;
  }
  const { ctx } = access;

  const canViewAuditLogs = await hasMenuPermission(ctx, 'audit-logs', 'view');
  const [metrics, rbac, logsResult] = await Promise.all([
    getExecutiveDashboardMetrics(),
    getRbacWorkspaceData(),
    canViewAuditLogs ? getRecentAuditLogs(6) : Promise.resolve(null),
  ]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="text-[11px] font-bold tracking-wider text-accent-gold uppercase">
            Executive Workspace · Nahdlatut Turats
          </p>
          <h1 className="font-serif text-2xl font-semibold text-fg sm:text-3xl">
            Ringkasan Operasional &amp; Khazanah
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={metrics.source === 'database' ? 'emerald' : 'amber'} dot>
            {metrics.source === 'database' ? 'PostgreSQL Live' : 'DB Offline'}
          </Badge>
          <Badge tone="gold">
            {rbac.roles.length} Role · {rbac.menus.length} Menu
          </Badge>
        </div>
      </div>

      {/* MFA Reminder Banner */}
      {!ctx.twoFactorEnabled ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300" />
            <div>
              <strong>MFA/2FA Belum Aktif pada Akun Anda.</strong>
              <p className="mt-0.5 opacity-90">
                Aktifkan verifikasi 2 langkah TOTP sekarang untuk keamanan penuh dan akses Pengaturan AI.
              </p>
            </div>
          </div>
          <Link
            href="/admin/profile"
            className="inline-flex h-8 shrink-0 items-center rounded-lg bg-amber-700 px-3.5 text-[11px] font-semibold text-white hover:bg-amber-800"
          >
            Aktifkan QR 2FA →
          </Link>
        </div>
      ) : null}

      {/* Primary KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/admin/maktabah" className="block">
          <StatCard
            label="Maktabah Kitab"
            value={metrics.totalKitab.toLocaleString('id-ID')}
            hint="Terindeks di PostgreSQL"
            icon={<BookOpen className="h-4 w-4" />}
          />
        </Link>
        <Link href="/admin/ulama" className="block">
          <StatCard
            label="Ulama Nusantara"
            value={metrics.totalUlama.toLocaleString('id-ID')}
            hint="Direktori & indeks karya"
            icon={<Users className="h-4 w-4" />}
          />
        </Link>
        <Link href="/admin/posts" className="block">
          <StatCard
            label="Artikel & Wacana"
            value={`${metrics.publishedPosts} / ${metrics.totalPosts}`}
            hint="Terbit / Total postingan"
            icon={<FileText className="h-4 w-4" />}
          />
        </Link>
        <Link href="/admin/digitize" className="block">
          <StatCard
            label="Studio Digitalisasi"
            value={metrics.totalDigitizeProjects}
            hint="Proyek OCR & pentashihan"
            icon={<ScanText className="h-4 w-4" />}
          />
        </Link>
      </div>

      {/* Secondary KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/admin/inventaris" className="block">
          <StatCard
            label="Manuskrip Inventaris"
            value={metrics.totalManuscripts}
            hint="Katalog kodikologis"
            icon={<ScrollText className="h-4 w-4" />}
          />
        </Link>
        <Link href="/admin/contributors" className="block">
          <StatCard
            label="Kontributor Pending"
            value={metrics.pendingContributors}
            hint="Menunggu kurasi"
            icon={<Users className="h-4 w-4" />}
            trend={
              metrics.pendingContributors > 0
                ? { text: 'Perlu cek', positive: false }
                : { text: 'Bersih', positive: true }
            }
          />
        </Link>
        <Link href="/admin/orders" className="block">
          <StatCard
            label="Pesanan Store"
            value={metrics.totalOrders}
            hint={`Omzet lunas: ${formatRupiah(metrics.paidRevenue)}`}
            icon={<ShoppingBag className="h-4 w-4" />}
          />
        </Link>
        <Link href="/admin/users" className="block">
          <StatCard
            label="Pengguna Workspace"
            value={metrics.totalUsers}
            hint={`${metrics.totalProducts} produk · ${metrics.totalEvents} agenda`}
            icon={<Users className="h-4 w-4" />}
          />
        </Link>
      </div>

      {/* Live Recharts Visualizations */}
      <DashboardChartsClient
        rumpunBreakdown={metrics.rumpunBreakdown}
        postStatusBreakdown={metrics.postStatusBreakdown}
      />

      {/* Quick Actions + Audit Log */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <h2 className="font-serif mb-3 text-xl font-semibold text-fg">Aksi Cepat</h2>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {[
              { href: '/admin/posts/new', label: 'Tulis Artikel Baru', desc: 'Editor Tiptap + Arab RTL' },
              { href: '/admin/digitize', label: 'Digitalisasi Kitab', desc: 'Upload PDF & OCR Vision AI' },
              { href: '/admin/ulama/new', label: 'Tambah Ulama', desc: 'Wilayah bertingkat & karya' },
              { href: '/admin/roles', label: 'Atur Matriks RBAC', desc: 'Hierarki level & izin menu' },
              { href: '/admin/profile', label: 'Keamanan & 2FA', desc: 'QR TOTP & sesi perangkat' },
              { href: '/showcase', label: 'UI Showcase', desc: 'Referensi komponen & layout' },
            ].map((a) => (
              <Link
                key={a.href}
                href={a.href}
                className="rounded-xl border border-line bg-surface-soft px-3.5 py-3 transition hover:border-line-strong hover:bg-surface-elevated"
              >
                <strong className="block text-xs font-semibold text-fg">{a.label}</strong>
                <span className="text-[11px] text-fg-muted">{a.desc}</span>
              </Link>
            ))}
          </div>
        </section>

        {logsResult ? (
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-fg">
                Audit Log Keamanan Terbaru
              </h2>
              <Link href="/admin/audit-logs" className="text-xs font-bold text-brand hover:underline">
                Lihat Semua →
              </Link>
            </div>
            <div className="space-y-2 text-xs">
              {logsResult.source === 'error' ? (
                <p role="alert" className="text-rose-700 dark:text-rose-300">
                  Audit log gagal dimuat: database tidak dapat diakses.
                </p>
              ) : logsResult.logs.length === 0 ? (
                <p className="text-fg-muted">Belum ada catatan aktivitas.</p>
              ) : (
                logsResult.logs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-line bg-surface-soft px-3.5 py-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong className="font-mono text-[11px] text-fg">{log.action}</strong>
                      <span className="text-[10.5px] text-fg-muted">
                        {new Date(log.createdAt).toLocaleString('id-ID')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-fg-muted">
                      {log.actorName} · {log.metadata ?? log.targetType}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
