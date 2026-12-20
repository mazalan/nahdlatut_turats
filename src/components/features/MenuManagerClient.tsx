'use client';

import { Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import {
  createAdminMenuAction,
  deleteAdminMenuAction,
  updateAdminMenuAction,
} from '@/app/admin/actions';
import { AdminIcon } from '@/components/features/AdminIcon';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  buildMenuTree,
  flattenMenuTree,
  type AdminMenuRecord,
  type MenuPermissionFlags,
} from '@/lib/rbac-tree';

const ICON_OPTIONS = [
  'layout-dashboard',
  'shield-check',
  'file-text',
  'layers',
  'image',
  'book-open',
  'users',
  'scroll-text',
  'shopping-bag',
  'key-round',
  'list-tree',
  'scan-text',
  'settings',
  'sparkles',
  'circle',
] as const;

export function MenuManagerClient({
  initialMenus,
  isDatabaseLive,
}: {
  initialMenus: readonly AdminMenuRecord[];
  isDatabaseLive: boolean;
}) {
  const [menus, setMenus] = useState<AdminMenuRecord[]>([...initialMenus]);
  const [deleteTarget, setDeleteTarget] = useState<AdminMenuRecord | null>(null);
  const [isPending, startTransition] = useTransition();

  const [label, setLabel] = useState('');
  const [slug, setSlug] = useState('');
  const [parentId, setParentId] = useState<string>('');
  const [routePath, setRoutePath] = useState('/admin/');
  const [icon, setIcon] = useState<string>('circle');
  const [sortOrder, setSortOrder] = useState(100);

  const parents = menus.filter((m) => m.parentId === null);
  const tree = buildMenuTree(menus, new Map<string, MenuPermissionFlags>(), {
    includeHidden: true,
    includeInactive: true,
    bypassPermission: true,
  });
  const flatRows = flattenMenuTree(tree);

  function handleCreate(e: React.FormEvent<HTMLFormElement>): void {
    e.preventDefault();
    startTransition(async () => {
      const res = await createAdminMenuAction({
        parentId: parentId || null,
        slug,
        label,
        icon,
        routePath,
        sortOrder,
        isVisible: true,
        isActive: true,
      });
      if (res.ok) {
        toast.success(res.message);
        setMenus((prev) => [
          ...prev,
          {
            id: `temp-${Date.now()}`,
            parentId: parentId || null,
            slug,
            label,
            icon,
            routePath,
            sortOrder,
            isVisible: true,
            isActive: true,
          },
        ]);
        setLabel('');
        setSlug('');
      } else {
        toast.error(res.message);
      }
    });
  }

  function toggleVisibility(menu: AdminMenuRecord): void {
    startTransition(async () => {
      const res = await updateAdminMenuAction({
        id: menu.id,
        parentId: menu.parentId,
        slug: menu.slug,
        label: menu.label,
        icon: menu.icon,
        routePath: menu.routePath,
        sortOrder: menu.sortOrder,
        isVisible: !menu.isVisible,
        isActive: menu.isActive,
      });
      if (res.ok) {
        toast.success(res.message);
        setMenus((prev) =>
          prev.map((m) => (m.id === menu.id ? { ...m, isVisible: !m.isVisible } : m)),
        );
      } else {
        toast.error(res.message);
      }
    });
  }

  function confirmDelete(): void {
    if (!deleteTarget) return;
    const target = deleteTarget;
    startTransition(async () => {
      const res = await deleteAdminMenuAction(target.id);
      if (res.ok) {
        toast.success(res.message);
        setMenus((prev) => prev.filter((m) => m.id !== target.id));
      } else {
        toast.error(res.message);
      }
      setDeleteTarget(null);
    });
  }

  return (
    <div className="space-y-4">
      {!isDatabaseLive ? (
        <div className="rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          Menampilkan <strong>Seed Preview</strong> (Login &amp; hubungkan PostgreSQL live untuk
          menyimpan perubahan menu).
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-soft px-5 py-4">
            <h2 className="font-serif text-xl font-semibold text-fg">
              Struktur Tree Menu (Parent → Child)
            </h2>
            <Badge tone="neutral">{flatRows.length} Menu</Badge>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-soft text-[11px] font-bold tracking-wider text-fg-muted uppercase">
                  <th className="px-4 py-3">Menu</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3">Route</th>
                  <th className="px-4 py-3">Urutan</th>
                  <th className="px-4 py-3">Tampil</th>
                  <th className="px-4 py-3 text-right">Hapus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {flatRows.map(({ menu, depth }) => (
                  <tr key={menu.id} className="transition-colors hover:bg-surface-soft">
                    <td className="px-4 py-3">
                      <div
                        className="flex items-center gap-2"
                        style={{ paddingLeft: `${depth * 20}px` }}
                      >
                        <AdminIcon
                          name={menu.icon}
                          className={`h-4 w-4 ${depth === 0 ? 'text-accent-gold' : 'text-brand'}`}
                        />
                        <span className={depth === 0 ? 'font-bold text-fg' : 'text-fg-secondary'}>
                          {depth > 0 ? '└ ' : ''}
                          {menu.label}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-fg-muted">{menu.slug}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-fg-secondary">
                      {menu.routePath}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-fg-secondary">{menu.sortOrder}</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => toggleVisibility(menu)}
                        className="cursor-pointer"
                      >
                        <Badge tone={menu.isVisible ? 'emerald' : 'neutral'} dot>
                          {menu.isVisible ? (
                            <>
                              <Eye className="h-3 w-3" />
                              Tampil
                            </>
                          ) : (
                            <>
                              <EyeOff className="h-3 w-3" />
                              Sembunyi
                            </>
                          )}
                        </Badge>
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-lg text-fg-muted hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                        aria-label={`Hapus ${menu.label}`}
                        disabled={isPending}
                        onClick={() => setDeleteTarget(menu)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <form
          onSubmit={handleCreate}
          className="h-fit space-y-3 rounded-2xl border border-line bg-surface p-5 shadow-xs"
        >
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-accent-gold" />
            <h2 className="font-serif text-xl font-semibold text-fg">Tambah Menu Baru</h2>
          </div>

          <label className="block text-xs font-semibold text-fg-secondary">
            Parent Group
            <select
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs font-normal text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            >
              <option value="">(Jadikan Parent Group)</option>
              {parents.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-semibold text-fg-secondary">
            Label Menu
            <input
              type="text"
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Contoh: Kajian Sanad"
              className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs font-normal text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </label>

          <label className="block text-xs font-semibold text-fg-secondary">
            Slug (kebab-case)
            <input
              type="text"
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="kajian-sanad"
              className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-mono text-xs font-normal text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </label>

          <label className="block text-xs font-semibold text-fg-secondary">
            Route Path (<code>/admin/...</code> atau <code>#</code>)
            <input
              type="text"
              required
              value={routePath}
              onChange={(e) => setRoutePath(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-mono text-xs font-normal text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-fg-secondary">
              Ikon
              <select
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-2 text-xs font-normal text-fg outline-none focus:border-brand"
              >
                {ICON_OPTIONS.map((i) => (
                  <option key={i} value={i}>
                    {i}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-fg-secondary">
              Sort Order
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs font-normal text-fg outline-none focus:border-brand"
              />
            </label>
          </div>

          <Button type="submit" className="w-full" loading={isPending}>
            Simpan Menu
          </Button>
        </form>
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        tone="danger"
        title={`Hapus menu "${deleteTarget?.label ?? ''}"?`}
        description="Relasi izin menu di matriks RBAC juga akan ikut terdampak. Jika menu ini adalah parent group, pastikan child menu sudah dipindahkan terlebih dahulu."
        confirmLabel="Ya, Hapus Menu"
        loading={isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
