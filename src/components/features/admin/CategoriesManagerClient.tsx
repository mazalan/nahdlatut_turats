'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { PenSquare, Plus, Tag, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  createTagAction,
  deleteCategoryAction,
  deleteTagAction,
  upsertCategoryAction,
} from '@/app/admin/modules-actions';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import type { AdminCategoryRow, AdminTagRow } from '@/lib/dal/admin-modules';
import { slugify } from '@/lib/format';

interface CatForm {
  id?: string;
  slug: string;
  name: string;
  type: AdminCategoryRow['type'];
  description: string;
}

const EMPTY_CAT: CatForm = {
  slug: '',
  name: '',
  type: 'artikel',
  description: '',
};

export function CategoriesManagerClient({
  initialCategories,
  initialTags,
  isDatabaseLive,
}: {
  initialCategories: readonly AdminCategoryRow[];
  initialTags: readonly AdminTagRow[];
  isDatabaseLive: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catForm, setCatForm] = useState<CatForm>(EMPTY_CAT);
  const [deleteCat, setDeleteCat] = useState<AdminCategoryRow | null>(null);
  const [deleteTag, setDeleteTag] = useState<AdminTagRow | null>(null);

  const [newTagName, setNewTagName] = useState('');

  function openCreateCat(): void {
    setCatForm(EMPTY_CAT);
    setCatModalOpen(true);
  }

  function openEditCat(row: AdminCategoryRow): void {
    setCatForm({
      id: row.id,
      slug: row.slug,
      name: row.name,
      type: row.type,
      description: row.description ?? '',
    });
    setCatModalOpen(true);
  }

  function submitCategory(e: React.FormEvent): void {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertCategoryAction({
        ...catForm,
        slug: catForm.slug || slugify(catForm.name),
        description: catForm.description || null,
      });
      if (res.ok) {
        toast.success(res.message);
        setCatModalOpen(false);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  function submitTag(e: React.FormEvent): void {
    e.preventDefault();
    if (!newTagName.trim()) return;
    startTransition(async () => {
      const res = await createTagAction({
        name: newTagName.trim(),
        slug: slugify(newTagName.trim()),
      });
      if (res.ok) {
        toast.success(res.message);
        setNewTagName('');
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  const columns: LegacyColumnDef<AdminCategoryRow, unknown>[] = [
    {
      accessorKey: 'name',
      header: 'Kategori',
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-fg">{row.original.name}</p>
          <p className="font-mono text-[11px] text-fg-muted">{row.original.slug}</p>
        </div>
      ),
    },
    {
      accessorKey: 'type',
      header: 'Tipe',
      cell: ({ row }) => <Badge tone="gold">{row.original.type}</Badge>,
    },
    {
      accessorKey: 'description',
      header: 'Deskripsi',
      cell: ({ row }) => (
        <span className="line-clamp-1 max-w-xs text-fg-secondary">
          {row.original.description ?? '—'}
        </span>
      ),
    },
    {
      accessorKey: 'postCount',
      header: 'Artikel',
      cell: ({ row }) => <span className="tabular-nums text-fg-muted">{row.original.postCount}</span>,
    },
    {
      id: 'actions',
      header: 'Aksi',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button variant="outline" size="sm" onClick={() => openEditCat(row.original)}>
            <PenSquare className="h-3 w-3" />
            Sunting
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-lg text-fg-muted hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
            aria-label={`Hapus kategori ${row.original.name}`}
            onClick={() => setDeleteCat(row.original)}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {!isDatabaseLive ? (
        <div className="rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          PostgreSQL belum terhubung atau migrasi <code>0009</code> belum dijalankan.
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-fg">Kategori Wacana</h2>
            <Button size="sm" onClick={openCreateCat}>
              <Plus className="h-3.5 w-3.5" />
              Kategori Baru
            </Button>
          </div>
          <DataTable
            data={[...initialCategories]}
            columns={columns}
            searchPlaceholder="Cari kategori atau tipe…"
            emptyTitle="Belum ada kategori"
            defaultPageSize={10}
          />
        </div>

        <section className="h-fit rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <div className="mb-3 flex items-center gap-2">
            <Tag className="h-4 w-4 text-accent-gold" />
            <h2 className="font-serif text-xl font-semibold text-fg">
              Manajemen Tag ({initialTags.length})
            </h2>
          </div>

          <form onSubmit={submitTag} className="mb-4 flex gap-2">
            <input
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              placeholder="Tambah tag (mis. Pesantren)…"
              className="h-9 flex-1 rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand"
            />
            <Button type="submit" size="sm" loading={isPending}>
              Tambah
            </Button>
          </form>

          {initialTags.length === 0 ? (
            <p className="text-xs text-fg-muted">Belum ada tag terdaftar.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {initialTags.map((t) => (
                <span
                  key={t.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-soft px-2.5 py-1 text-xs text-fg"
                >
                  <span>#{t.name}</span>
                  <span className="text-[10px] text-fg-muted tabular-nums">({t.usageCount})</span>
                  <button
                    type="button"
                    aria-label={`Hapus tag ${t.name}`}
                    onClick={() => setDeleteTag(t)}
                    className="cursor-pointer text-fg-muted hover:text-rose-600"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </section>
      </div>

      <Modal
        open={catModalOpen}
        onOpenChange={setCatModalOpen}
        title={catForm.id ? 'Sunting Kategori' : 'Tambah Kategori Baru'}
        size="md"
      >
        <form onSubmit={submitCategory} className="space-y-3.5 text-xs">
          <label className="block font-semibold text-fg-secondary">
            Nama Kategori
            <input
              required
              value={catForm.name}
              onChange={(e) => {
                const name = e.target.value;
                setCatForm((f) => ({ ...f, name, slug: f.id ? f.slug : slugify(name) }));
              }}
              className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
            />
          </label>
          <label className="block font-semibold text-fg-secondary">
            Slug
            <input
              required
              value={catForm.slug}
              onChange={(e) => setCatForm({ ...catForm, slug: e.target.value })}
              className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-mono font-normal text-fg outline-none focus:border-brand"
            />
          </label>
          <label className="block font-semibold text-fg-secondary">
            Tipe Konten
            <select
              value={catForm.type}
              onChange={(e) =>
                setCatForm({ ...catForm, type: e.target.value as AdminCategoryRow['type'] })
              }
              className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-2.5 font-normal text-fg outline-none focus:border-brand"
            >
              <option value="artikel">Artikel</option>
              <option value="berita">Berita</option>
              <option value="resensi">Resensi</option>
              <option value="kajian_sanad">Kajian Sanad</option>
            </select>
          </label>
          <label className="block font-semibold text-fg-secondary">
            Deskripsi Singkat
            <textarea
              rows={2}
              value={catForm.description}
              onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
              className="mt-1 w-full rounded-xl border border-line bg-surface-soft p-2.5 font-normal text-fg outline-none focus:border-brand"
            />
          </label>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="outline" onClick={() => setCatModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={isPending}>
              Simpan
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteCat !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteCat(null);
        }}
        tone="danger"
        title={`Hapus kategori "${deleteCat?.name ?? ''}"?`}
        description="Kategori yang masih digunakan oleh artikel tidak dapat dihapus (constraint RESTRICT)."
        confirmLabel="Ya, Hapus Kategori"
        loading={isPending}
        onConfirm={() => {
          if (!deleteCat) return;
          const target = deleteCat;
          startTransition(async () => {
            const res = await deleteCategoryAction(target.id);
            if (res.ok) {
              toast.success(res.message);
              router.refresh();
            } else {
              toast.error(res.message);
            }
            setDeleteCat(null);
          });
        }}
      />

      <ConfirmDialog
        open={deleteTag !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTag(null);
        }}
        tone="danger"
        title={`Hapus tag "#${deleteTag?.name ?? ''}"?`}
        description="Relasi tag pada artikel terkait juga akan ikut dilepas."
        confirmLabel="Ya, Hapus Tag"
        loading={isPending}
        onConfirm={() => {
          if (!deleteTag) return;
          const target = deleteTag;
          startTransition(async () => {
            const res = await deleteTagAction(target.id);
            if (res.ok) {
              toast.success(res.message);
              router.refresh();
            } else {
              toast.error(res.message);
            }
            setDeleteTag(null);
          });
        }}
      />
    </div>
  );
}
