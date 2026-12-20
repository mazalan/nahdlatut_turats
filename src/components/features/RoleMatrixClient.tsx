'use client';

import { Plus } from 'lucide-react';
import { useMemo, useState, useTransition } from 'react';
import { createRoleAction, upsertMenuPermissionAction } from '@/app/admin/actions';
import {
  buildMenuTree,
  EMPTY_PERMISSIONS,
  flattenMenuTree,
  type AdminMenuRecord,
  type MenuPermissionFlags,
  type RoleMenuPermissionRecord,
  type RoleRecord,
} from '@/lib/rbac-tree';

const FLAG_COLS: readonly { key: keyof MenuPermissionFlags; label: string }[] = [
  { key: 'canView', label: 'View' },
  { key: 'canCreate', label: 'Create' },
  { key: 'canUpdate', label: 'Update' },
  { key: 'canDelete', label: 'Delete' },
  { key: 'canPublish', label: 'Publish' },
  { key: 'canVerify', label: 'Verify' },
  { key: 'canExport', label: 'Export' },
];

export function RoleMatrixClient({
  initialRoles,
  menus,
  initialPermissions,
  isDatabaseLive,
}: {
  initialRoles: readonly RoleRecord[];
  menus: readonly AdminMenuRecord[];
  initialPermissions: readonly RoleMenuPermissionRecord[];
  isDatabaseLive: boolean;
}) {
  const [roleList, setRoleList] = useState<RoleRecord[]>([...initialRoles]);
  const [perms, setPerms] = useState<RoleMenuPermissionRecord[]>([...initialPermissions]);
  const [selectedRoleId, setSelectedRoleId] = useState<string>(initialRoles[0]?.id ?? '');
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newLevel, setNewLevel] = useState(40);
  const [newDesc, setNewDesc] = useState('');

  const selectedRole = roleList.find((r) => r.id === selectedRoleId);

  const flatMenus = useMemo(() => {
    const tree = buildMenuTree(menus, new Map<string, MenuPermissionFlags>(), {
      includeHidden: true,
      includeInactive: true,
      bypassPermission: true,
    });
    return flattenMenuTree(tree);
  }, [menus]);

  function getFlags(roleId: string, menuId: string): MenuPermissionFlags {
    const row = perms.find((p) => p.roleId === roleId && p.menuId === menuId);
    if (!row) return { ...EMPTY_PERMISSIONS };
    return {
      canView: row.canView,
      canCreate: row.canCreate,
      canUpdate: row.canUpdate,
      canDelete: row.canDelete,
      canPublish: row.canPublish,
      canVerify: row.canVerify,
      canExport: row.canExport,
    };
  }

  function handleToggle(menuId: string, key: keyof MenuPermissionFlags) {
    if (!selectedRole) return;
    const current = getFlags(selectedRole.id, menuId);
    const updated: MenuPermissionFlags = { ...current, [key]: !current[key] };

    startTransition(async () => {
      const res = await upsertMenuPermissionAction({
        roleId: selectedRole.id,
        menuId,
        ...updated,
      });
      setFeedback({ ok: res.ok, msg: res.message });
      if (res.ok) {
        setPerms((prev) => {
          const idx = prev.findIndex((p) => p.roleId === selectedRole.id && p.menuId === menuId);
          const nextRow: RoleMenuPermissionRecord = {
            roleId: selectedRole.id,
            menuId,
            ...updated,
          };
          if (idx === -1) return [...prev, nextRow];
          const copy = [...prev];
          copy[idx] = nextRow;
          return copy;
        });
      }
    });
  }

  function handleCreateRole(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createRoleAction({
        name: newName,
        slug: newSlug,
        level: newLevel,
        description: newDesc,
      });
      setFeedback({ ok: res.ok, msg: res.message });
      if (res.ok) {
        const created: RoleRecord = {
          id: `temp-role-${Date.now()}`,
          slug: newSlug,
          name: newName,
          level: newLevel,
          description: newDesc,
          isSystem: false,
        };
        setRoleList((prev) => [...prev, created].sort((a, b) => b.level - a.level));
        setNewName('');
        setNewSlug('');
        setNewDesc('');
      }
    });
  }

  return (
    <div className="space-y-5">
      {feedback ? (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
            feedback.ok
              ? 'border-emerald-700/30 bg-emerald-soft text-[#0e5138]'
              : 'border-red-300 bg-red-50 text-red-800'
          }`}
        >
          {feedback.msg}
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[290px_1fr]">
        <div className="space-y-4">
          <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-4 shadow-sm">
            <h2 className="font-serif mb-3 text-lg font-semibold text-emerald-950">
              Pilih Role (Level 1–100)
            </h2>
            <div className="space-y-1.5">
              {roleList.map((role) => (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => setSelectedRoleId(role.id)}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs transition ${
                    role.id === selectedRoleId
                      ? 'border-gold-400 bg-emerald-900 font-semibold text-parchment-50'
                      : 'border-parchment-200 bg-parchment-100 text-ink-900 hover:border-gold-400'
                  }`}
                >
                  <span>{role.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      role.id === selectedRoleId
                        ? 'bg-gold-400 text-emerald-950'
                        : 'bg-parchment-200 text-ink-700'
                    }`}
                  >
                    Lv. {role.level}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleCreateRole}
            className="space-y-2.5 rounded-2xl border border-gold-400 bg-parchment-50 p-4 shadow-sm"
          >
            <div className="flex items-center gap-1.5">
              <Plus className="h-4 w-4 text-gold-600" />
              <h3 className="font-serif text-base font-semibold text-emerald-950">
                Tambah Role Baru
              </h3>
            </div>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nama role (mis. Pentashih)"
              className="h-9 w-full rounded-lg border border-parchment-300 bg-white px-3 text-xs"
            />
            <input
              type="text"
              required
              value={newSlug}
              onChange={(e) => setNewSlug(e.target.value)}
              placeholder="slug-kebab-case"
              className="h-9 w-full rounded-lg border border-parchment-300 bg-white px-3 font-mono text-xs"
            />
            <input
              type="number"
              min={1}
              max={99}
              value={newLevel}
              onChange={(e) => setNewLevel(Number(e.target.value))}
              className="h-9 w-full rounded-lg border border-parchment-300 bg-white px-3 text-xs"
            />
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Deskripsi singkat..."
              className="h-9 w-full rounded-lg border border-parchment-300 bg-white px-3 text-xs"
            />
            <button
              type="submit"
              disabled={isPending}
              className="h-9 w-full rounded-full bg-emerald-900 text-xs font-bold text-parchment-50 hover:bg-emerald-800 disabled:opacity-60"
            >
              Buat Role
            </button>
          </form>
        </div>

        <section className="overflow-x-auto rounded-2xl border border-gold-400 bg-parchment-50 p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-xl font-semibold text-emerald-950">
                Matriks Akses Menu — {selectedRole?.name ?? '-'}
              </h2>
              <p className="text-[11px] text-ink-500">
                Perubahan langsung di-enforce di server via{' '}
                <code className="font-mono">requireMenuPermission()</code>.
              </p>
            </div>
            {!isDatabaseLive ? (
              <span className="rounded-full bg-gold-soft px-2.5 py-0.5 text-[10.5px] font-bold text-[#8a5a10]">
                Seed Preview
              </span>
            ) : null}
          </div>

          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-parchment-300 bg-parchment-100 text-ink-700">
                <th className="p-2.5">Menu</th>
                {FLAG_COLS.map((c) => (
                  <th key={c.key} className="p-2.5 text-center">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {flatMenus.map(({ menu, depth }) => {
                const flags = selectedRole
                  ? getFlags(selectedRole.id, menu.id)
                  : EMPTY_PERMISSIONS;
                return (
                  <tr key={menu.id} className="border-b border-parchment-200">
                    <td className="p-2.5 whitespace-nowrap">
                      <span
                        className={depth === 0 ? 'font-bold text-emerald-950' : 'text-ink-900'}
                        style={{ paddingLeft: `${depth * 18}px` }}
                      >
                        {depth > 0 ? '└ ' : ''}
                        {menu.label}
                      </span>
                    </td>
                    {FLAG_COLS.map((col) => (
                      <td key={col.key} className="p-2.5 text-center">
                        <input
                          type="checkbox"
                          disabled={isPending}
                          checked={flags[col.key]}
                          onChange={() => handleToggle(menu.id, col.key)}
                          aria-label={`${menu.label} ${col.label}`}
                          className="h-4 w-4 accent-emerald-900"
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
