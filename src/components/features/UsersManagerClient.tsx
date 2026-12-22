'use client';

import { useMemo, useState, useTransition } from 'react';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { ShieldAlert, ShieldCheck, UserCheck, UserX } from 'lucide-react';
import { toast } from 'sonner';
import { updateAdminUserAction } from '@/app/admin/actions';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable } from '@/components/ui/DataTable';
import type { AdminUserSummary } from '@/lib/dal/rbac';
import type { RoleRecord } from '@/lib/rbac-tree';

interface PendingToggle {
  user: AdminUserSummary;
  nextRoleId: string;
  nextActive: boolean;
  reason: 'deactivate' | 'activate' | 'role';
}

export function UsersManagerClient({
  initialUsers,
  roles,
  isDatabaseLive,
}: {
  initialUsers: readonly AdminUserSummary[];
  roles: readonly RoleRecord[];
  isDatabaseLive: boolean;
}) {
  const [userList, setUserList] = useState<AdminUserSummary[]>([...initialUsers]);
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [pendingToggle, setPendingToggle] = useState<PendingToggle | null>(null);
  const [isPending, startTransition] = useTransition();

  const filteredUsers = useMemo(() => {
    if (roleFilter === 'all') return userList;
    return userList.filter((u) => (u.roleId ?? '') === roleFilter || u.roleSlug === roleFilter);
  }, [roleFilter, userList]);

  async function commitUpdate(user: AdminUserSummary, nextRoleId: string, nextActive: boolean): Promise<void> {
    const res = await updateAdminUserAction({
      userId: user.id,
      roleId: nextRoleId,
      isActive: nextActive,
    });
    if (res.ok) {
      toast.success(res.message);
      const nextRole = roles.find((r) => r.id === nextRoleId);
      setUserList((prev) =>
        prev.map((u) =>
          u.id === user.id
            ? {
                ...u,
                roleId: nextRoleId,
                roleSlug: nextRole?.slug ?? u.roleSlug,
                roleName: nextRole?.name ?? u.roleName,
                roleLevel: nextRole?.level ?? u.roleLevel,
                isActive: nextActive,
              }
            : u,
        ),
      );
    } else {
      toast.error(res.message);
    }
  }

  function handleRoleChange(user: AdminUserSummary, nextRoleId: string): void {
    const currentRoleId = user.roleId ?? roles[0]?.id ?? '';
    if (nextRoleId === currentRoleId) return;
    setPendingToggle({
      user,
      nextRoleId,
      nextActive: user.isActive,
      reason: 'role',
    });
  }

  const columns: LegacyColumnDef<AdminUserSummary, unknown>[] = [
    {
      accessorKey: 'name',
      header: 'Pengguna',
      cell: ({ row }) => {
        const u = row.original;
        return (
          <div className="min-w-0">
            <p className="font-semibold text-fg">{u.name}</p>
            <p className="text-[11px] text-fg-muted">{u.email}</p>
          </div>
        );
      },
    },
    {
      accessorKey: 'roleName',
      header: 'Role RBAC',
      cell: ({ row }) => {
        const u = row.original;
        return (
          <select
            aria-label={`Role untuk ${u.name}`}
            disabled={isPending}
            value={u.roleId ?? roles[0]?.id ?? ''}
            onChange={(e) => handleRoleChange(u, e.target.value)}
            className="h-8 rounded-lg border border-line bg-surface px-2.5 text-xs font-medium text-fg outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:opacity-50"
          >
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        );
      },
    },
    {
      accessorKey: 'roleLevel',
      header: 'Level',
      cell: ({ row }) => (
        <Badge tone={row.original.roleLevel >= 80 ? 'gold' : 'emerald'}>
          Lv. {row.original.roleLevel}
        </Badge>
      ),
    },
    {
      accessorKey: 'twoFactorEnabled',
      header: 'MFA / 2FA',
      cell: ({ row }) =>
        row.original.twoFactorEnabled ? (
          <Badge tone="emerald" dot>
            <ShieldCheck className="h-3 w-3" />
            Aktif
          </Badge>
        ) : (
          <Badge tone="amber" dot>
            <ShieldAlert className="h-3 w-3" />
            Belum Aktif
          </Badge>
        ),
    },
    {
      accessorKey: 'isActive',
      header: 'Status Akun',
      cell: ({ row }) =>
        row.original.isActive ? (
          <Badge tone="emerald" dot>
            Aktif
          </Badge>
        ) : (
          <Badge tone="rose" dot>
            Nonaktif
          </Badge>
        ),
    },
    {
      id: 'actions',
      header: 'Aksi',
      enableSorting: false,
      cell: ({ row }) => {
        const u = row.original;
        return (
          <div className="flex justify-end">
            <Button
              variant={u.isActive ? 'outline' : 'secondary'}
              size="sm"
              disabled={isPending}
              onClick={() =>
                setPendingToggle({
                  user: u,
                  nextRoleId: u.roleId ?? roles[0]?.id ?? '',
                  nextActive: !u.isActive,
                  reason: u.isActive ? 'deactivate' : 'activate',
                })
              }
            >
              {u.isActive ? (
                <>
                  <UserX className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                  Nonaktifkan
                </>
              ) : (
                <>
                  <UserCheck className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                  Aktifkan
                </>
              )}
            </Button>
          </div>
        );
      },
    },
  ];

  const targetRoleName = pendingToggle
    ? (roles.find((r) => r.id === pendingToggle.nextRoleId)?.name ?? 'role terpilih')
    : '';

  return (
    <div className="space-y-3">
      {!isDatabaseLive ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-300/70 bg-rose-50 px-4 py-2.5 text-xs text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
        >
          <strong>Daftar pengguna gagal dimuat</strong> karena database tidak dapat diakses. Data
          tidak ditampilkan agar tidak menyesatkan; muat ulang halaman setelah koneksi pulih.
        </div>
      ) : null}

      <DataTable
        data={filteredUsers}
        columns={columns}
        searchPlaceholder="Cari nama atau email pengguna…"
        emptyTitle="Tidak ada pengguna yang sesuai"
        emptyDescription="Coba ubah filter role atau kata kunci pencarian."
        defaultPageSize={10}
        toolbarSlot={
          <select
            aria-label="Filter role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-9 rounded-xl border border-line bg-surface px-3 text-xs text-fg outline-none focus:border-brand"
          >
            <option value="all">Semua Role ({userList.length})</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} (Lv. {r.level})
              </option>
            ))}
          </select>
        }
        csvExport={{
          fileName: 'pengguna-nahdlatut-turats',
          columns: [
            { header: 'Nama', accessor: (r) => r.name },
            { header: 'Email', accessor: (r) => r.email },
            { header: 'Role', accessor: (r) => r.roleName },
            { header: 'Level', accessor: (r) => r.roleLevel },
            { header: 'MFA Aktif', accessor: (r) => (r.twoFactorEnabled ? 'Ya' : 'Tidak') },
            { header: 'Status', accessor: (r) => (r.isActive ? 'Aktif' : 'Nonaktif') },
            { header: 'Dibuat', accessor: (r) => r.createdAt },
          ],
        }}
      />

      <ConfirmDialog
        open={pendingToggle !== null}
        onOpenChange={(open) => {
          if (!open) setPendingToggle(null);
        }}
        tone={
          pendingToggle?.reason === 'deactivate'
            ? 'danger'
            : pendingToggle?.reason === 'role'
              ? 'warning'
              : 'info'
        }
        title={
          pendingToggle?.reason === 'deactivate'
            ? `Nonaktifkan akun ${pendingToggle.user.name}?`
            : pendingToggle?.reason === 'role'
              ? `Ubah role ${pendingToggle.user.name}?`
              : `Aktifkan kembali ${pendingToggle?.user.name ?? ''}?`
        }
        description={
          pendingToggle?.reason === 'deactivate'
            ? `Pengguna ${pendingToggle.user.email} tidak dapat mengakses dashboard admin sampai diaktifkan kembali. Semua perubahan tercatat di audit log.`
            : pendingToggle?.reason === 'role'
              ? `Hak akses ${pendingToggle.user.email} akan diubah ke "${targetRoleName}". Server akan memvalidasi aturan anti privilege escalation.`
              : `Pengguna ${pendingToggle?.user.email ?? ''} akan kembali memperoleh akses sesuai role-nya.`
        }
        confirmLabel={
          pendingToggle?.reason === 'deactivate'
            ? 'Ya, Nonaktifkan'
            : pendingToggle?.reason === 'role'
              ? 'Ya, Ubah Role'
              : 'Ya, Aktifkan'
        }
        loading={isPending}
        onConfirm={() => {
          if (!pendingToggle) return;
          startTransition(async () => {
            await commitUpdate(
              pendingToggle.user,
              pendingToggle.nextRoleId,
              pendingToggle.nextActive,
            );
            setPendingToggle(null);
          });
        }}
      />
    </div>
  );
}
