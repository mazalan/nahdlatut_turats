import type { Metadata } from 'next';
import { UsersManagerClient } from '@/components/features/UsersManagerClient';
import { getAdminUsers, getRbacWorkspaceData } from '@/lib/dal/rbac';

export const metadata: Metadata = {
  title: 'Manajemen Pengguna',
  robots: { index: false, follow: false },
};

export default async function AdminUsersPage() {
  const [rbac, usersResult] = await Promise.all([getRbacWorkspaceData(), getAdminUsers(50)]);

  return (
    <div className="space-y-5">
      <div className="border-b border-parchment-300 pb-4">
        <p className="text-[11px] font-bold tracking-wider text-gold-600 uppercase">
          Access Control · Pengguna
        </p>
        <h1 className="font-serif text-2xl font-semibold text-emerald-950 sm:text-3xl">
          Manajemen Pengguna &amp; Assignment Role
        </h1>
        <p className="mt-1 text-xs text-ink-500">
          Kelola status aktif akun, verifikasi status MFA/2FA, dan tetapkan role sesuai hierarki
          level RBAC.
        </p>
      </div>

      <UsersManagerClient
        initialUsers={usersResult.users}
        roles={rbac.roles}
        isDatabaseLive={usersResult.source === 'database'}
      />
    </div>
  );
}
