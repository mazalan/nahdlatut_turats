import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { AdminShellClient } from '@/components/features/AdminShellClient';
import { getSessionOrNull } from '@/lib/dal/auth';
import { getAdminContextOrNull, getRbacWorkspaceData } from '@/lib/dal/rbac';
import { sanitizeNextPath } from '@/lib/security/redirect';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getAdminContextOrNull();

  if (!ctx) {
    // Signed in but not admitted (e.g. contributor awaiting approval): send them to a page
    // outside /admin instead of the login form. Redirecting (not rendering inside this
    // layout) guarantees no admin page segment is rendered for them.
    const session = await getSessionOrNull();
    if (session) {
      redirect('/kontributor/menunggu');
    }

    const hdrs = await headers();
    const attempted = sanitizeNextPath(hdrs.get('x-nt-pathname'), '/admin');
    redirect(`/login?next=${encodeURIComponent(attempted)}`);
  }

  // Roles that must use 2FA and are past their grace period may only open the profile
  // page to enrol. Pages and actions enforce this too (layouts persist across client
  // navigations, so this redirect alone would not be sufficient).
  if (ctx.mfa.state === 'required') {
    const hdrs = await headers();
    const currentPath = hdrs.get('x-nt-pathname') ?? '';
    if (!currentPath.startsWith('/admin/profile')) {
      redirect('/admin/profile?mfa=required');
    }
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
