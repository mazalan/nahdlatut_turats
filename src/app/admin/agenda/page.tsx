import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { AgendaManagerClient } from '@/components/features/admin/AgendaManagerClient';
import { getAdminEvents } from '@/lib/dal/admin-modules';
import { checkMenuPageAccess } from '@/lib/dal/rbac';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Agenda & Turats Center',
  robots: { index: false, follow: false },
};

export default async function AdminAgendaPage() {
  const access = await checkMenuPageAccess('agenda');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/agenda');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Agenda & Turats Center" roleName={access.ctx.roleName} />;
  }
  const { source, items } = await getAdminEvents();

  return (
    <div className="space-y-5">
      <div className="border-b border-line pb-4">
        <p className="text-[11px] font-bold tracking-wider text-accent-gold uppercase">
          Khazanah &amp; Turats · Kegiatan
        </p>
        <h1 className="font-serif text-2xl font-semibold text-fg sm:text-3xl">
          Agenda &amp; Turats Center
        </h1>
        <p className="mt-1 text-xs text-fg-muted">
          Atur jadwal webinar, workshop filologi, festival manuskrip, narasumber, dan kuota peserta.
        </p>
      </div>

      <AgendaManagerClient initialItems={items} isDatabaseLive={source === 'database'} />
    </div>
  );
}
