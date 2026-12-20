'use client';

import { useState, useTransition } from 'react';
import { updateAdminUserAction } from '@/app/admin/actions';
import type { AdminUserSummary } from '@/lib/dal/rbac';
import type { RoleRecord } from '@/lib/rbac-tree';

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
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleUpdate(user: AdminUserSummary, nextRoleId: string, nextActive: boolean) {
    startTransition(async () => {
      const res = await updateAdminUserAction({
        userId: user.id,
        roleId: nextRoleId,
        isActive: nextActive,
      });
      setFeedback({ ok: res.ok, msg: res.message });
      if (res.ok) {
        const nextRole = roles.find((r) => r.id === nextRoleId);
        setUserList((prev) =>
          prev.map((u) =>
            u.id === user.id
              ? {
                  ...u,
                  roleId: nextRoleId,
                  roleName: nextRole?.name ?? u.roleName,
                  roleLevel: nextRole?.level ?? u.roleLevel,
                  isActive: nextActive,
                }
              : u,
          ),
        );
      }
    });
  }

  return (
    <section className="overflow-x-auto rounded-2xl border border-gold-400 bg-parchment-50 p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-xl font-semibold text-emerald-950">
          Daftar Pengguna ({userList.length})
        </h2>
        {!isDatabaseLive ? (
          <span className="rounded-full bg-gold-soft px-2.5 py-0.5 text-[10.5px] font-bold text-[#8a5a10]">
            Seed Preview
          </span>
        ) : null}
      </div>

      {feedback ? (
        <div
          className={`mb-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
            feedback.ok
              ? 'border-emerald-700/30 bg-emerald-soft text-[#0e5138]'
              : 'border-red-300 bg-red-50 text-red-800'
          }`}
        >
          {feedback.msg}
        </div>
      ) : null}

      <table className="w-full border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-parchment-300 bg-parchment-100 text-ink-700">
            <th className="p-3">Pengguna</th>
            <th className="p-3">Email</th>
            <th className="p-3">Role RBAC</th>
            <th className="p-3">Level</th>
            <th className="p-3">MFA / 2FA</th>
            <th className="p-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {userList.map((u) => (
            <tr key={u.id} className="border-b border-parchment-200">
              <td className="p-3 font-bold text-emerald-950">{u.name}</td>
              <td className="p-3 text-ink-600">{u.email}</td>
              <td className="p-3">
                <select
                  aria-label={`Role untuk ${u.name}`}
                  disabled={isPending}
                  value={u.roleId ?? roles[0]?.id ?? ''}
                  onChange={(e) => handleUpdate(u, e.target.value, u.isActive)}
                  className="h-8 rounded-lg border border-parchment-300 bg-white px-2 text-xs font-medium"
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </td>
              <td className="p-3">
                <span className="rounded-full bg-emerald-900 px-2.5 py-0.5 text-[10.5px] font-bold text-parchment-50">
                  Lv. {u.roleLevel}
                </span>
              </td>
              <td className="p-3">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                    u.twoFactorEnabled
                      ? 'bg-emerald-soft text-[#0e5138]'
                      : 'bg-gold-soft text-[#8a5a10]'
                  }`}
                >
                  {u.twoFactorEnabled ? 'Aktif' : 'Belum Aktif'}
                </span>
              </td>
              <td className="p-3">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleUpdate(u, u.roleId ?? roles[0]?.id ?? '', !u.isActive)}
                  className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                    u.isActive
                      ? 'bg-emerald-soft text-[#0e5138]'
                      : 'bg-parchment-200 text-ink-500'
                  }`}
                >
                  {u.isActive ? 'Aktif' : 'Nonaktif'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
