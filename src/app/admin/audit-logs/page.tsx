import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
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
  const { source, logs } = await getRecentAuditLogs(100);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-parchment-300 pb-4">
        <div>
          <p className="text-[11px] font-bold tracking-wider text-gold-600 uppercase">
            Keamanan &amp; Kepatuhan
          </p>
          <h1 className="font-serif text-2xl font-semibold text-emerald-950 sm:text-3xl">
            Audit Log Aktivitas Sensitif
          </h1>
        </div>
        <span className="rounded-full bg-gold-soft px-3 py-1 text-[10.5px] font-bold text-[#8a5a10]">
          Source: {source === 'database' ? 'PostgreSQL Live' : 'Seed Preview'}
        </span>
      </div>

      <section className="overflow-x-auto rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-parchment-300 bg-parchment-100 text-ink-700">
              <th className="p-3">Waktu</th>
              <th className="p-3">Aktor</th>
              <th className="p-3">Aksi</th>
              <th className="p-3">Target</th>
              <th className="p-3">Detail</th>
              <th className="p-3">IP</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id} className="border-b border-parchment-200">
                <td className="p-3 whitespace-nowrap text-ink-500">
                  {new Date(log.createdAt).toLocaleString('id-ID')}
                </td>
                <td className="p-3 font-bold text-emerald-950">{log.actorName}</td>
                <td className="p-3 font-mono text-[11px] text-emerald-900">{log.action}</td>
                <td className="p-3 text-ink-600">{log.targetType}</td>
                <td className="p-3 text-ink-700">{log.metadata ?? '-'}</td>
                <td className="p-3 font-mono text-[11px] text-ink-500">{log.ipAddress ?? '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
