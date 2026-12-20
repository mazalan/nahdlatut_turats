import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { MenuManagerClient } from '@/components/features/MenuManagerClient';
import { checkMenuPageAccess, getRbacWorkspaceData } from '@/lib/dal/rbac';

export const metadata: Metadata = {
  title: 'Manajemen Menu Admin (Parent / Child)',
  robots: { index: false, follow: false },
};

export default async function AdminMenusPage() {
  const access = await checkMenuPageAccess('menus');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/menus');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Manajemen Menu" roleName={access.ctx.roleName} />;
  }
  const rbac = await getRbacWorkspaceData();

  return (
    <div className="space-y-5">
      <div className="border-b border-parchment-300 pb-4">
        <p className="text-[11px] font-bold tracking-wider text-gold-600 uppercase">
          Dynamic RBAC · Navigasi Sidebar
        </p>
        <h1 className="font-serif text-2xl font-semibold text-emerald-950 sm:text-3xl">
          Manajemen Menu Parent &amp; Child
        </h1>
        <p className="mt-1 text-xs text-ink-500">
          Atur hierarki parent/child, urutan tampil, route path, dan visibilitas menu admin yang
          dirender dinamis dari PostgreSQL.
        </p>
      </div>

      <MenuManagerClient initialMenus={rbac.menus} isDatabaseLive={rbac.source === 'database'} />
    </div>
  );
}
