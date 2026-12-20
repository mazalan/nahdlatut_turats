import { notFound, redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { PageEditorClient } from '@/components/features/PageEditorClient';
import { getAdminPageById } from '@/lib/dal/cms';
import { checkMenuPageAccess } from '@/lib/dal/rbac';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EditAdminPageRoute({ params }: PageProps) {
  const { id } = await params;
  const access = await checkMenuPageAccess('pages');
  if (access.status === 'unauthenticated') redirect(`/login?next=/admin/pages/${id}`);
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Laman Statis" roleName={access.ctx.roleName} />;
  }
  const page = await getAdminPageById(id);
  if (!page) {
    notFound();
  }
  return <PageEditorClient initialPage={page} />;
}
