import { redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { AdminMaktabahCurationClient } from '@/components/features/AdminMaktabahCurationClient';
import { getCurationWorkspaceData } from '@/lib/dal/maktabah-curation';
import { checkMenuPageAccess } from '@/lib/dal/rbac';

export const dynamic = 'force-dynamic';

export default async function AdminMaktabahCurationPage() {
  const access = await checkMenuPageAccess('maktabah');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/maktabah/kurasi');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Kurasi & Kategori Maktabah" roleName={access.ctx.roleName} />;
  }

  const initialData = await getCurationWorkspaceData();
  return <AdminMaktabahCurationClient initialData={initialData} />;
}
