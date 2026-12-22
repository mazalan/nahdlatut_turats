import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { AdminAuditLogsClient } from '@/components/features/AdminAuditLogsClient';
import { Badge } from '@/components/ui/Badge';
import { checkMenuPageAccess, getRecentAuditLogs } from '@/lib/dal/rbac';

export const metadata: Metadata = {
  title: 'Audit Log Keamanan',
  robots: { index: false, follow: false },
};

export default async function AdminAuditLogsPage() {
  const access = await checkMenuPageAccess('audit-logs');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/audit-logs');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Audit Log Keamanan" roleName={access.ctx.roleName} />;
  }
  const { source, logs } = await getRecentAuditLogs(150);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="text-[11px] font-bold tracking-wider text-accent-gold uppercase">
            Keamanan &amp; Kepatuhan
          </p>
          <h1 className="font-serif text-2xl font-semibold text-fg sm:text-3xl">
            Audit Log Aktivitas Sensitif
          </h1>
          <p className="mt-1 text-xs text-fg-muted">
            Rekam jejak tak terhapuskan untuk login, perubahan RBAC, publikasi, dan ekspor data.
          </p>
        </div>
        <Badge tone={source === 'database' ? 'emerald' : 'rose'} dot>
          {source === 'database' ? 'PostgreSQL Live' : 'Gagal Dimuat'}
        </Badge>
      </div>

      {source === 'error' ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-300/70 bg-rose-50 px-4 py-2.5 text-xs text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
        >
          <strong>Audit log gagal dimuat</strong> karena database tidak dapat diakses. Tidak ada
          data yang ditampilkan; periksa koneksi PostgreSQL lalu muat ulang halaman.
        </div>
      ) : null}

      <AdminAuditLogsClient logs={logs} />
    </div>
  );
}
