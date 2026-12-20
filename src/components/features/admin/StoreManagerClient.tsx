'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { PenSquare, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { deleteProductAction, upsertProductAction } from '@/app/admin/modules-actions';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import type { ProductVariant } from '@/db/schema';
import type { AdminProductRow } from '@/lib/dal/admin-modules';
import { formatRupiah, slugify } from '@/lib/format';

interface FormState {
  id?: string;
  slug: string;
  title: string;
  category: string;
  description: string;
  isbn: string;
  price: number;
  stock: number;
  weightGrams: number;
  isPublished: boolean;
  coverKey: string;
  variants: ProductVariant[];
}

const EMPTY_FORM: FormState = {
  slug: '',
  title: '',
  category: 'Kitab Tahqiq',
  description: '',
  isbn: '',
  price: 0,
  stock: 0,
  weightGrams: 500,
  isPublished: true,
  coverKey: '',
  variants: [],
};

export function StoreManagerClient({
  initialItems,
  isDatabaseLive,
}: {
  initialItems: readonly AdminProductRow[];
  isDatabaseLive: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminProductRow | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  function openCreate(): void {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(row: AdminProductRow): void {
    setForm({
      id: row.id,
      slug: row.slug,
      title: row.title,
      category: row.category,
      description: row.description ?? '',
      isbn: row.isbn ?? '',
      price: row.price,
      stock: row.stock,
      weightGrams: row.weightGrams,
      isPublished: row.isPublished,
      coverKey: row.coverKey ?? '',
      variants: row.variants.length > 0 ? row.variants.map((v) => ({ ...v })) : [],
    });
    setModalOpen(true);
  }

  function addVariant(): void {
    setForm((f) => ({
      ...f,
      variants: [...f.variants, { label: '', price: f.price, stock: f.stock }],
    }));
  }

  function updateVariant(idx: number, patch: Partial<ProductVariant>): void {
    setForm((f) => ({
      ...f,
      variants: f.variants.map((v, i) => (i === idx ? { ...v, ...patch } : v)),
    }));
  }

  function removeVariant(idx: number): void {
    setForm((f) => ({
      ...f,
      variants: f.variants.filter((_, i) => i !== idx),
    }));
  }

  function handleSubmit(e: React.FormEvent): void {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertProductAction({
        ...form,
        slug: form.slug || slugify(form.title),
        description: form.description || null,
        isbn: form.isbn || null,
        coverKey: form.coverKey || null,
        variants: form.variants.filter((v) => v.label.trim().length > 0),
      });
      if (res.ok) {
        toast.success(res.message);
        setModalOpen(false);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  function confirmDelete(): void {
    if (!deleteTarget) return;
    const target = deleteTarget;
    startTransition(async () => {
      const res = await deleteProductAction(target.id);
      if (res.ok) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.message);
      }
      setDeleteTarget(null);
    });
  }

  const columns: LegacyColumnDef<AdminProductRow, unknown>[] = [
    {
      accessorKey: 'title',
      header: 'Produk',
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="font-semibold text-fg">{row.original.title}</p>
          <p className="font-mono text-[11px] text-fg-muted">/store/{row.original.slug}</p>
        </div>
      ),
    },
    {
      accessorKey: 'category',
      header: 'Kategori',
      cell: ({ row }) => <Badge tone="neutral">{row.original.category}</Badge>,
    },
    {
      accessorKey: 'price',
      header: 'Harga',
      cell: ({ row }) => (
        <span className="font-semibold tabular-nums text-fg">
          {formatRupiah(row.original.price)}
        </span>
      ),
    },
    {
      accessorKey: 'stock',
      header: 'Stok',
      cell: ({ row }) => (
        <Badge tone={row.original.stock > 10 ? 'emerald' : row.original.stock > 0 ? 'amber' : 'rose'}>
          {row.original.stock} pcs
        </Badge>
      ),
    },
    {
      accessorKey: 'isPublished',
      header: 'Tayang',
      cell: ({ row }) => (
        <Badge tone={row.original.isPublished ? 'emerald' : 'neutral'} dot>
          {row.original.isPublished ? 'Aktif' : 'Draf'}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: 'Aksi',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button variant="outline" size="sm" onClick={() => openEdit(row.original)}>
            <PenSquare className="h-3 w-3" />
            Sunting
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-lg text-fg-muted hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
            aria-label={`Hapus ${row.original.title}`}
            onClick={() => setDeleteTarget(row.original)}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {!isDatabaseLive ? (
        <div className="rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          PostgreSQL belum terhubung atau migrasi <code>0009</code> belum dijalankan.
        </div>
      ) : null}

      <div className="flex justify-end">
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Tambah Produk
        </Button>
      </div>

      <DataTable
        data={[...initialItems]}
        columns={columns}
        searchPlaceholder="Cari judul produk atau kategori…"
        emptyTitle="Belum ada produk di Turats Store"
        emptyDescription='Klik "Tambah Produk" untuk mulai mengisi katalog buku/edisi kritis.'
        csvExport={{
          fileName: 'produk-turats-store',
          columns: [
            { header: 'Judul', accessor: (p) => p.title },
            { header: 'Slug', accessor: (p) => p.slug },
            { header: 'Kategori', accessor: (p) => p.category },
            { header: 'ISBN', accessor: (p) => p.isbn ?? '' },
            { header: 'Harga', accessor: (p) => p.price },
            { header: 'Stok', accessor: (p) => p.stock },
            { header: 'Berat (g)', accessor: (p) => p.weightGrams },
            { header: 'Tayang', accessor: (p) => (p.isPublished ? 'Ya' : 'Tidak') },
          ],
        }}
      />

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={form.id ? 'Sunting Produk Store' : 'Tambah Produk Store Baru'}
        description="Kelola harga, stok, ISBN, berat kirim, dan varian JSONB (Hardcover/Softcover/Bundel)."
        size="xl"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block font-semibold text-fg-secondary">
              Judul Produk
              <input
                required
                value={form.title}
                onChange={(e) => {
                  const title = e.target.value;
                  setForm((f) => ({ ...f, title, slug: f.id ? f.slug : slugify(title) }));
                }}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
            <label className="block font-semibold text-fg-secondary">
              Slug URL
              <input
                required
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-mono font-normal text-fg outline-none focus:border-brand"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block font-semibold text-fg-secondary">
              Kategori
              <input
                required
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="Kitab Tahqiq / Faksimili / Merchandise"
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
            <label className="block font-semibold text-fg-secondary">
              ISBN (opsional)
              <input
                value={form.isbn}
                onChange={(e) => setForm({ ...form, isbn: e.target.value })}
                placeholder="978-623-..."
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-mono font-normal text-fg outline-none focus:border-brand"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block font-semibold text-fg-secondary">
              Harga Dasar (Rp)
              <input
                type="number"
                min={0}
                required
                value={form.price}
                onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
            <label className="block font-semibold text-fg-secondary">
              Stok Total
              <input
                type="number"
                min={0}
                required
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
            <label className="block font-semibold text-fg-secondary">
              Berat (gram)
              <input
                type="number"
                min={0}
                value={form.weightGrams}
                onChange={(e) => setForm({ ...form, weightGrams: Number(e.target.value) })}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
          </div>

          <label className="block font-semibold text-fg-secondary">
            Deskripsi Produk
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="mt-1 w-full rounded-xl border border-line bg-surface-soft p-3 font-normal text-fg outline-none focus:border-brand"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <label className="block font-semibold text-fg-secondary">
              R2 Cover Key (opsional)
              <input
                value={form.coverKey}
                onChange={(e) => setForm({ ...form, coverKey: e.target.value })}
                placeholder="media/products/..."
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-mono font-normal text-fg outline-none focus:border-brand"
              />
            </label>
            <label className="flex h-9 items-center gap-2 rounded-xl border border-line bg-surface-soft px-3 font-semibold text-fg-secondary">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                className="h-4 w-4 accent-[#0c3b2e] dark:accent-[#2ea07d]"
              />
              Tayangkan di Store
            </label>
          </div>

          {/* Dynamic Variants */}
          <div className="rounded-xl border border-line bg-surface-soft p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-semibold text-fg">Varian Produk ({form.variants.length})</span>
              <Button type="button" variant="outline" size="sm" onClick={addVariant}>
                <Plus className="h-3 w-3" />
                Tambah Varian
              </Button>
            </div>
            {form.variants.length === 0 ? (
              <p className="text-[11px] text-fg-muted">
                Opsional. Tambahkan jika ada pilihan seperti Hardcover, Softcover, atau Bundel.
              </p>
            ) : (
              <div className="space-y-2">
                {form.variants.map((v, idx) => (
                  <div key={idx} className="grid grid-cols-[1fr_110px_80px_36px] gap-2">
                    <input
                      value={v.label}
                      onChange={(e) => updateVariant(idx, { label: e.target.value })}
                      placeholder="Label varian"
                      className="h-8 rounded-lg border border-line bg-surface px-2.5 text-fg outline-none focus:border-brand"
                    />
                    <input
                      type="number"
                      min={0}
                      value={v.price}
                      onChange={(e) => updateVariant(idx, { price: Number(e.target.value) })}
                      placeholder="Harga"
                      className="h-8 rounded-lg border border-line bg-surface px-2 text-fg outline-none focus:border-brand"
                    />
                    <input
                      type="number"
                      min={0}
                      value={v.stock}
                      onChange={(e) => updateVariant(idx, { stock: Number(e.target.value) })}
                      placeholder="Stok"
                      className="h-8 rounded-lg border border-line bg-surface px-2 text-fg outline-none focus:border-brand"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 rounded-lg text-rose-600"
                      onClick={() => removeVariant(idx)}
                      aria-label="Hapus varian"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={isPending}>
              {form.id ? 'Simpan Perubahan' : 'Tambahkan Produk'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        tone="danger"
        title={`Hapus produk "${deleteTarget?.title ?? ''}"?`}
        description="Produk yang sudah dipakai pada item pesanan tidak dapat dihapus untuk menjaga integritas transaksi."
        confirmLabel="Ya, Hapus Produk"
        loading={isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
