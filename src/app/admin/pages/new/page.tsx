import { redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { PageEditorClient } from '@/components/features/PageEditorClient';
import { checkMenuPageAccess } from '@/lib/dal/rbac';

export const dynamic = 'force-dynamic';

export default async function NewAdminPageRoute() {
  const access = await checkMenuPageAccess('pages');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/pages/new');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Laman Statis" roleName={access.ctx.roleName} />;
  }
  return <PageEditorClient />;
}
