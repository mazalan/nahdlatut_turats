import { notFound, redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { UlamaEditorClient } from '@/components/features/UlamaEditorClient';
import { checkMenuPageAccess } from '@/lib/dal/rbac';
import { getAdminUlamaDetail, getAdminUlamaOptions } from '@/lib/dal/ulama';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EditAdminUlamaPage({ params }: PageProps) {
  const { id } = await params;
  const access = await checkMenuPageAccess('ulama');
  if (access.status === 'unauthenticated') redirect(`/login?next=/admin/ulama/${id}`);
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Direktori Ulama" roleName={access.ctx.roleName} />;
  }
  const [detail, options] = await Promise.all([
    getAdminUlamaDetail(id),
    getAdminUlamaOptions(),
  ]);
  if (!detail) {
    notFound();
  }
  return <UlamaEditorClient initialUlama={detail} ulamaOptions={options} />;
}
