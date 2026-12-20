import type { Metadata } from 'next';
import { RoleMatrixClient } from '@/components/features/RoleMatrixClient';
import { getRbacWorkspaceData } from '@/lib/dal/rbac';

export const metadata: Metadata = {
  title: 'Role, Level & Matriks Akses Menu',
  robots: { index: false, follow: false },
};

export default async function AdminRolesPage() {
  const rbac = await getRbacWorkspaceData();

  return (
    <div className="space-y-5">
      <div className="border-b border-parchment-300 pb-4">
        <p className="text-[11px] font-bold tracking-wider text-gold-600 uppercase">
          Dynamic RBAC · Anti Privilege Escalation
        </p>
        <h1 className="font-serif text-2xl font-semibold text-emerald-950 sm:text-3xl">
          Role, Hierarki Level &amp; Matriks Akses
        </h1>
        <p className="mt-1 text-xs text-ink-500">
          Admin dengan level lebih rendah tidak dapat mengelola atau mempromosikan akun ke level
          yang sama atau lebih tinggi.
        </p>
      </div>

      <RoleMatrixClient
        initialRoles={rbac.roles}
        menus={rbac.menus}
        initialPermissions={rbac.permissions}
        isDatabaseLive={rbac.source === 'database'}
      />
    </div>
  );
}
