import { redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { checkMenuPageAccess } from '@/lib/dal/rbac';
import { UlamaEditorClient } from '@/components/features/UlamaEditorClient';
import { getAdminUlamaOptions } from '@/lib/dal/ulama';

export const dynamic = 'force-dynamic';

export default async function NewAdminUlamaPage() {
  const access = await checkMenuPageAccess('ulama');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/ulama/new');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Direktori Ulama" roleName={access.ctx.roleName} />;
  }
  const options = await getAdminUlamaOptions();
  return <UlamaEditorClient ulamaOptions={options} />;
}
