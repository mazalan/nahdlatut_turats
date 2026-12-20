import { redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { AdminMaktabahClient } from '@/components/features/AdminMaktabahClient';
import { checkMenuPageAccess } from '@/lib/dal/rbac';
import { getMaktabahCatalog } from '@/lib/maktabah/reader-service';

export const dynamic = 'force-dynamic';

export default async function AdminMaktabahPage() {
  const access = await checkMenuPageAccess('maktabah');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/maktabah');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Maktabah Kitab" roleName={access.ctx.roleName} />;
  }
  const { source, categories, books } = await getMaktabahCatalog();
  return <AdminMaktabahClient source={source} categories={categories} books={books} />;
}
