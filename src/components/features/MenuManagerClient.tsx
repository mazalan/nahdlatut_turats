'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useState, useTransition } from 'react';
import {
  createAdminMenuAction,
  deleteAdminMenuAction,
  updateAdminMenuAction,
} from '@/app/admin/actions';
import { AdminIcon } from '@/components/features/AdminIcon';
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
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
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

  function handleCreate(e: React.FormEvent<HTMLFormElement>) {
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
      setFeedback({ ok: res.ok, msg: res.message });
      if (res.ok) {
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
      }
    });
  }

  function toggleVisibility(menu: AdminMenuRecord) {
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
      setFeedback({ ok: res.ok, msg: res.message });
      if (res.ok) {
        setMenus((prev) =>
          prev.map((m) => (m.id === menu.id ? { ...m, isVisible: !m.isVisible } : m)),
        );
      }
    });
  }

  function handleDelete(menuId: string) {
    startTransition(async () => {
      const res = await deleteAdminMenuAction(menuId);
      setFeedback({ ok: res.ok, msg: res.message });
      if (res.ok) {
        setMenus((prev) => prev.filter((m) => m.id !== menuId));
      }
    });
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
      <section className="overflow-x-auto rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-xl font-semibold text-emerald-950">
            Struktur Tree Menu (Parent → Child)
          </h2>
          {!isDatabaseLive ? (
            <span className="rounded-full bg-gold-soft px-2.5 py-0.5 text-[10.5px] font-bold text-[#8a5a10]">
              Seed Preview (Login + DB live untuk simpan)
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
              <th className="p-3">Menu</th>
              <th className="p-3">Slug</th>
              <th className="p-3">Route</th>
              <th className="p-3">Urutan</th>
              <th className="p-3">Tampil</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {flatRows.map(({ menu, depth }) => (
              <tr key={menu.id} className="border-b border-parchment-200">
                <td className="p-3">
                  <div
                    className="flex items-center gap-2"
                    style={{ paddingLeft: `${depth * 20}px` }}
                  >
                    <AdminIcon
                      name={menu.icon}
                      className={`h-4 w-4 ${depth === 0 ? 'text-gold-600' : 'text-emerald-800'}`}
                    />
                    <span className={depth === 0 ? 'font-bold text-emerald-950' : 'text-ink-900'}>
                      {depth > 0 ? '└ ' : ''}
                      {menu.label}
                    </span>
                  </div>
                </td>
                <td className="p-3 font-mono text-[11px] text-ink-500">{menu.slug}</td>
                <td className="p-3 font-mono text-[11px] text-ink-700">{menu.routePath}</td>
                <td className="p-3">{menu.sortOrder}</td>
                <td className="p-3">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => toggleVisibility(menu)}
                    className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                      menu.isVisible
                        ? 'bg-emerald-soft text-[#0e5138]'
                        : 'bg-parchment-200 text-ink-500'
                    }`}
                  >
                    {menu.isVisible ? 'Tampil' : 'Sembunyi'}
                  </button>
                </td>
                <td className="p-3 text-right">
                  <button
                    type="button"
                    aria-label={`Hapus ${menu.label}`}
                    disabled={isPending}
                    onClick={() => handleDelete(menu.id)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-500 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <form
        onSubmit={handleCreate}
        className="h-fit space-y-3 rounded-2xl border border-gold-400 bg-parchment-50 p-5 shadow-sm"
      >
        <div className="flex items-center gap-2">
          <Plus className="h-4 w-4 text-gold-600" />
          <h2 className="font-serif text-xl font-semibold text-emerald-950">Tambah Menu Baru</h2>
        </div>

        <label className="block text-xs font-bold text-ink-700">
          Parent Group
          <select
            value={parentId}
            onChange={(e) => setParentId(e.target.value)}
            className="mt-1 h-9 w-full rounded-lg border border-parchment-300 bg-white px-3 text-xs font-normal"
          >
            <option value="">(Jadikan Parent Group)</option>
            {parents.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-bold text-ink-700">
          Label Menu
          <input
            type="text"
            required
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Contoh: Kajian Sanad"
            className="mt-1 h-9 w-full rounded-lg border border-parchment-300 bg-white px-3 text-xs font-normal"
          />
        </label>

        <label className="block text-xs font-bold text-ink-700">
          Slug (kebab-case)
          <input
            type="text"
            required
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="kajian-sanad"
            className="mt-1 h-9 w-full rounded-lg border border-parchment-300 bg-white px-3 font-mono text-xs font-normal"
          />
        </label>

        <label className="block text-xs font-bold text-ink-700">
          Route Path (`/admin/...` atau `#`)
          <input
            type="text"
            required
            value={routePath}
            onChange={(e) => setRoutePath(e.target.value)}
            className="mt-1 h-9 w-full rounded-lg border border-parchment-300 bg-white px-3 font-mono text-xs font-normal"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs font-bold text-ink-700">
            Ikon
            <select
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-parchment-300 bg-white px-2 text-xs font-normal"
            >
              {ICON_OPTIONS.map((i) => (
                <option key={i} value={i}>
                  {i}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-bold text-ink-700">
            Sort Order
            <input
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value))}
              className="mt-1 h-9 w-full rounded-lg border border-parchment-300 bg-white px-3 text-xs font-normal"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="h-10 w-full rounded-full bg-emerald-900 text-xs font-bold text-parchment-50 transition hover:bg-emerald-800 disabled:opacity-60"
        >
          {isPending ? 'Menyimpan...' : 'Simpan Menu'}
        </button>
      </form>
    </div>
  );
}
