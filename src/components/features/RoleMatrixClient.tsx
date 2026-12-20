'use client';

import { Plus, Shield } from 'lucide-react';
import { useMemo, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { createRoleAction, upsertMenuPermissionAction } from '@/app/admin/actions';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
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

  function handleToggle(menuId: string, menuLabel: string, key: keyof MenuPermissionFlags): void {
    if (!selectedRole) return;
    const current = getFlags(selectedRole.id, menuId);
    const updated: MenuPermissionFlags = { ...current, [key]: !current[key] };

    startTransition(async () => {
      const res = await upsertMenuPermissionAction({
        roleId: selectedRole.id,
        menuId,
        ...updated,
      });
      if (res.ok) {
        toast.success(`${menuLabel} · ${key}: ${updated[key] ? 'Diizinkan' : 'Dicabut'}`);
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
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleCreateRole(e: React.FormEvent<HTMLFormElement>): void {
    e.preventDefault();
    startTransition(async () => {
      const res = await createRoleAction({
        name: newName,
        slug: newSlug,
        level: newLevel,
        description: newDesc,
      });
      if (res.ok) {
        toast.success(res.message);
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
      } else {
        toast.error(res.message);
      }
    });
  }

  return (
    <div className="space-y-4">
      {!isDatabaseLive ? (
        <div className="rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          Menampilkan <strong>Seed Preview</strong>. Hubungkan PostgreSQL live untuk menyimpan
          perubahan matriks izin.
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[290px_1fr]">
        <div className="space-y-4">
          <div className="rounded-2xl border border-line bg-surface p-4 shadow-xs">
            <h2 className="font-serif mb-3 flex items-center gap-2 text-lg font-semibold text-fg">
              <Shield className="h-4 w-4 text-accent-gold" />
              Pilih Role (Lv. 1–100)
            </h2>
            <div className="space-y-1.5">
              {roleList.map((role) => {
                const active = role.id === selectedRoleId;
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => setSelectedRoleId(role.id)}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs transition ${
                      active
                        ? 'border-gold-400 bg-brand font-semibold text-brand-fg shadow-xs'
                        : 'border-line bg-surface-soft text-fg hover:border-line-strong hover:bg-surface-elevated'
                    }`}
                  >
                    <span className="truncate">{role.name}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                        active
                          ? 'bg-gold-400 text-emerald-950'
                          : 'bg-surface-elevated text-fg-secondary'
                      }`}
                    >
                      Lv. {role.level}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={handleCreateRole}
            className="space-y-2.5 rounded-2xl border border-line bg-surface p-4 shadow-xs"
          >
            <div className="flex items-center gap-1.5">
              <Plus className="h-4 w-4 text-accent-gold" />
              <h3 className="font-serif text-base font-semibold text-fg">Tambah Role Baru</h3>
            </div>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nama role (mis. Pentashih)"
              className="h-9 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
            <input
              type="text"
              required
              value={newSlug}
              onChange={(e) => setNewSlug(e.target.value)}
              placeholder="slug-kebab-case"
              className="h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-mono text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
            <input
              type="number"
              min={1}
              max={99}
              value={newLevel}
              onChange={(e) => setNewLevel(Number(e.target.value))}
              className="h-9 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Deskripsi singkat…"
              className="h-9 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
            <Button type="submit" className="w-full" loading={isPending}>
              Buat Role
            </Button>
          </form>
        </div>

        <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-soft px-5 py-4">
            <div>
              <h2 className="font-serif text-xl font-semibold text-fg">
                Matriks Akses Menu — {selectedRole?.name ?? '-'}
              </h2>
              <p className="text-[11px] text-fg-muted">
                Setiap perubahan langsung di-enforce di server via{' '}
                <code className="font-mono">requireMenuPermission()</code>.
              </p>
            </div>
            {selectedRole ? (
              <Badge tone="gold">Level {selectedRole.level}</Badge>
            ) : null}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-soft text-[11px] font-bold tracking-wider text-fg-muted uppercase">
                  <th className="px-4 py-3">Menu</th>
                  {FLAG_COLS.map((c) => (
                    <th key={c.key} className="px-3 py-3 text-center">
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {flatMenus.map(({ menu, depth }) => {
                  const flags = selectedRole
                    ? getFlags(selectedRole.id, menu.id)
                    : EMPTY_PERMISSIONS;
                  return (
                    <tr key={menu.id} className="transition-colors hover:bg-surface-soft">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={
                            depth === 0 ? 'font-bold text-fg' : 'text-fg-secondary'
                          }
                          style={{ paddingLeft: `${depth * 18}px` }}
                        >
                          {depth > 0 ? '└ ' : ''}
                          {menu.label}
                        </span>
                      </td>
                      {FLAG_COLS.map((col) => (
                        <td key={col.key} className="px-3 py-3 text-center">
                          <input
                            type="checkbox"
                            disabled={isPending}
                            checked={flags[col.key]}
                            onChange={() => handleToggle(menu.id, menu.label, col.key)}
                            aria-label={`${menu.label} ${col.label}`}
                            className="h-4 w-4 cursor-pointer rounded accent-[#0c3b2e] dark:accent-[#2ea07d]"
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
