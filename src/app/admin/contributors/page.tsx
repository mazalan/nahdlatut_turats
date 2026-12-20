import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { ContributorsManagerClient } from '@/components/features/admin/ContributorsManagerClient';
import { getAdminContributorApplications } from '@/lib/dal/admin-modules';
import { checkMenuPageAccess } from '@/lib/dal/rbac';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Pendaftaran Kontributor',
  robots: { index: false, follow: false },
};

export default async function AdminContributorsPage() {
  const access = await checkMenuPageAccess('contributors');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/contributors');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Pendaftaran Kontributor" roleName={access.ctx.roleName} />;
  }
  const { source, items } = await getAdminContributorApplications();

  return (
    <div className="space-y-5">
      <div className="border-b border-line pb-4">
        <p className="text-[11px] font-bold tracking-wider text-accent-gold uppercase">
          CMS &amp; Redaksi · Komunitas
        </p>
        <h1 className="font-serif text-2xl font-semibold text-fg sm:text-3xl">
          Kurasi Pendaftaran Kontributor
        </h1>
        <p className="mt-1 text-xs text-fg-muted">
          Verifikasi profil, keahlian aksara, dan sampel karya sebelum menyetujui atau menolak
          pengajuan.
        </p>
      </div>

      <ContributorsManagerClient initialItems={items} isDatabaseLive={source === 'database'} />
    </div>
  );
}
