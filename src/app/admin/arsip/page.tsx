import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { ArchiveDriveClient } from '@/components/features/archive/ArchiveDriveClient';
import { listArchiveWorkspace } from '@/lib/dal/archive';
import { checkMenuPageAccess } from '@/lib/dal/rbac';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Brankas Arsip & Galeri Temuan — Admin Nahdlatut Turats',
  robots: { index: false, follow: false },
};

export default async function AdminArsipPage() {
  const access = await checkMenuPageAccess('arsip');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/arsip');
  if (access.status === 'forbidden') {
    return (
      <AdminAccessDenied
        menuLabel="Brankas Arsip & Temuan"
        roleName={access.ctx.roleName}
      />
    );
  }

  const ctx = access.ctx;
  const isSuperAdmin = ctx.roleLevel >= 100 || ctx.role === 'super_admin';

  const initialData = await listArchiveWorkspace(
    {
      userId: ctx.userId,
      roleId: ctx.roleId,
      roleLevel: ctx.roleLevel,
      isSuperAdmin,
    },
    { scope: 'all', folderId: null },
  );

  return (
    <ArchiveDriveClient
      initialData={initialData}
      userRoleLevel={ctx.roleLevel}
      isSuperAdmin={isSuperAdmin}
    />
  );
}
