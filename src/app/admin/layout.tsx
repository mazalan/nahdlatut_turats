import { AdminShellClient } from '@/components/features/AdminShellClient';
import { getAdminContextOrNull, getRbacWorkspaceData } from '@/lib/dal/rbac';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getAdminContextOrNull();
  const rbac = await getRbacWorkspaceData(ctx?.role ?? 'super_admin');

  return (
    <AdminShellClient
      menuTree={rbac.menuTree}
      dataSource={rbac.source}
      userName={ctx?.name ?? 'Super Admin (Preview)'}
      roleName={ctx?.roleName ?? 'Super Admin'}
      roleLevel={ctx?.roleLevel ?? 100}
      twoFactorEnabled={ctx?.twoFactorEnabled ?? true}
    >
      {children}
    </AdminShellClient>
  );
}
