import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { AdminShellClient } from '@/components/features/AdminShellClient';
import { getAdminContextOrNull, getRbacWorkspaceData } from '@/lib/dal/rbac';
import { sanitizeNextPath } from '@/lib/security/redirect';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getAdminContextOrNull();

  if (!ctx) {
    const hdrs = await headers();
    const attempted = sanitizeNextPath(hdrs.get('x-nt-pathname'), '/admin');
    redirect(`/login?next=${encodeURIComponent(attempted)}`);
  }

  const rbac = await getRbacWorkspaceData(ctx.role);

  return (
    <AdminShellClient
      menuTree={rbac.menuTree}
      dataSource={rbac.source}
      userName={ctx.name}
      roleName={ctx.roleName}
      roleLevel={ctx.roleLevel}
      twoFactorEnabled={ctx.twoFactorEnabled}
    >
      {children}
    </AdminShellClient>
  );
}
