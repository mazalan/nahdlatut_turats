import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { TeamManagerClient } from '@/components/features/admin/TeamManagerClient';
import { getAdminTeamMembers } from '@/lib/dal/admin-modules';
import { checkMenuPageAccess } from '@/lib/dal/rbac';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Profil Tim Nahdlatut Turats',
  robots: { index: false, follow: false },
};

export default async function AdminTeamPage() {
  const access = await checkMenuPageAccess('team');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/team');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Profil Tim" roleName={access.ctx.roleName} />;
  }
  const { source, items } = await getAdminTeamMembers();

  return (
    <div className="space-y-5">
      <div className="border-b border-line pb-4">
        <p className="text-[11px] font-bold tracking-wider text-accent-gold uppercase">
          CMS &amp; Redaksi · Organisasi
        </p>
        <h1 className="font-serif text-2xl font-semibold text-fg sm:text-3xl">
          Profil Tim Nahdlatut Turats
        </h1>
        <p className="mt-1 text-xs text-fg-muted">
          Atur struktur pengurus, pentashih, peneliti, urutan tampil, dan status aktif pada halaman
          publik <code>/tim</code>.
        </p>
      </div>

      <TeamManagerClient initialItems={items} isDatabaseLive={source === 'database'} />
    </div>
  );
}
