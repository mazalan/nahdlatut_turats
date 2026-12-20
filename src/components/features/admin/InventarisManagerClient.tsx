'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { PenSquare, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { deleteManuscriptAction, upsertManuscriptAction } from '@/app/admin/modules-actions';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import type { AdminManuscriptRow, UlamaOption } from '@/lib/dal/admin-modules';
import { slugify } from '@/lib/format';

const STATUS_META: Readonly<
  Record<AdminManuscriptRow['status'], { label: string; tone: BadgeTone }>
> = {
  pending: { label: 'Menunggu', tone: 'neutral' },
  verified: { label: 'Terverifikasi', tone: 'sky' },
  restoration: { label: 'Restorasi', tone: 'amber' },
  digital: { label: 'Terdigitalisasi', tone: 'emerald' },
};

const SCRIPT_META: Readonly<Record<AdminManuscriptRow['scriptType'], string>> = {
  pegon: 'Arab Pegon',
  arab: 'Arab Klasik',
  jawi: 'Aksara Jawi',
  carakan: 'Carakan / Jawa',
};

interface FormState {
  id?: string;
  inventoryCode: string;
  slug: string;
  title: string;
  arabicTitle: string;
  authorUlamaId: string;
  collectionOwner: string;
  scriptType: AdminManuscriptRow['scriptType'];
  material: string;
  dimensions: string;
  inkNotes: string;
  colophon: string;
  physicalCondition: string;
  status: AdminManuscriptRow['status'];
  accessLevel: AdminManuscriptRow['accessLevel'];
  totalPages: number;
  coverKey: string;
}

const EMPTY_FORM: FormState = {
  inventoryCode: '',
  slug: '',
  title: '',
  arabicTitle: '',
  authorUlamaId: '',
  collectionOwner: '',
  scriptType: 'pegon',
  material: 'Kertas Dluwang',
  dimensions: '',
  inkNotes: '',
  colophon: '',
  physicalCondition: 'Baik',
  status: 'pending',
  accessLevel: 'public',
  totalPages: 0,
  coverKey: '',
};

export function InventarisManagerClient({
  initialItems,
  ulamaOptions,
  isDatabaseLive,
}: {
  initialItems: readonly AdminManuscriptRow[];
  ulamaOptions: readonly UlamaOption[];
  isDatabaseLive: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [statusFilter, setStatusFilter] = useState<'all' | AdminManuscriptRow['status']>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminManuscriptRow | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return [...initialItems];
    return initialItems.filter((i) => i.status === statusFilter);
  }, [initialItems, statusFilter]);

  function openCreate(): void {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(row: AdminManuscriptRow): void {
    setForm({
      id: row.id,
      inventoryCode: row.inventoryCode,
      slug: row.slug,
      title: row.title,
      arabicTitle: row.arabicTitle ?? '',
      authorUlamaId: row.authorUlamaId ?? '',
      collectionOwner: row.collectionOwner,
      scriptType: row.scriptType,
      material: row.material,
      dimensions: row.dimensions ?? '',
      inkNotes: row.inkNotes ?? '',
      colophon: row.colophon ?? '',
      physicalCondition: row.physicalCondition,
      status: row.status,
      accessLevel: row.accessLevel,
      totalPages: row.totalPages,
      coverKey: row.coverKey ?? '',
    });
    setModalOpen(true);
  }

  function handleSubmit(e: React.FormEvent): void {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertManuscriptAction({
        ...form,
        slug: form.slug || slugify(form.title),
        arabicTitle: form.arabicTitle || null,
        authorUlamaId: form.authorUlamaId || null,
        dimensions: form.dimensions || null,
        inkNotes: form.inkNotes || null,
        colophon: form.colophon || null,
        coverKey: form.coverKey || null,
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
      const res = await deleteManuscriptAction(target.id);
      if (res.ok) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.message);
      }
      setDeleteTarget(null);
    });
  }

  const columns: LegacyColumnDef<AdminManuscriptRow, unknown>[] = [
    {
      accessorKey: 'inventoryCode',
      header: 'Kode',
      cell: ({ row }) => (
        <code className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[11px] font-semibold text-brand">
          {row.original.inventoryCode}
        </code>
      ),
    },
    {
      accessorKey: 'title',
      header: 'Judul Manuskrip',
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="font-semibold text-fg">{row.original.title}</p>
          {row.original.arabicTitle ? (
            <p lang="ar" dir="rtl" className="font-arab text-right text-xs text-fg-muted">
              {row.original.arabicTitle}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      accessorKey: 'scriptType',
      header: 'Aksara / Bahan',
      cell: ({ row }) => (
        <div>
          <p className="text-fg-secondary">{SCRIPT_META[row.original.scriptType]}</p>
          <p className="text-[11px] text-fg-muted">{row.original.material}</p>
        </div>
      ),
    },
    {
      accessorKey: 'collectionOwner',
      header: 'Koleksi',
      cell: ({ row }) => (
        <div>
          <p className="text-fg-secondary">{row.original.collectionOwner}</p>
          {row.original.authorName ? (
            <p className="text-[11px] text-fg-muted">{row.original.authorName}</p>
          ) : null}
        </div>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => {
        const st = STATUS_META[row.original.status];
        return (
          <Badge tone={st.tone} dot>
            {st.label}
          </Badge>
        );
      },
    },
    {
      accessorKey: 'totalPages',
      header: 'Hlm',
      cell: ({ row }) => <span className="tabular-nums text-fg-muted">{row.original.totalPages}</span>,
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
          Daftarkan Manuskrip
        </Button>
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        searchPlaceholder="Cari kode inventaris, judul, atau pemilik koleksi…"
        emptyTitle="Belum ada manuskrip terinventarisasi"
        emptyDescription='Klik "Daftarkan Manuskrip" untuk mulai mencatat data kodikologi.'
        toolbarSlot={
          <select
            aria-label="Filter status manuskrip"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | AdminManuscriptRow['status'])
            }
            className="h-9 rounded-xl border border-line bg-surface px-3 text-xs text-fg outline-none focus:border-brand"
          >
            <option value="all">Semua Status ({initialItems.length})</option>
            <option value="pending">Menunggu</option>
            <option value="verified">Terverifikasi</option>
            <option value="restoration">Restorasi</option>
            <option value="digital">Terdigitalisasi</option>
          </select>
        }
        csvExport={{
          fileName: 'inventaris-manuskrip-nahdlatut-turats',
          columns: [
            { header: 'Kode', accessor: (m) => m.inventoryCode },
            { header: 'Judul', accessor: (m) => m.title },
            { header: 'Judul Arab', accessor: (m) => m.arabicTitle ?? '' },
            { header: 'Aksara', accessor: (m) => m.scriptType },
            { header: 'Bahan', accessor: (m) => m.material },
            { header: 'Kondisi', accessor: (m) => m.physicalCondition },
            { header: 'Pemilik', accessor: (m) => m.collectionOwner },
            { header: 'Status', accessor: (m) => m.status },
            { header: 'Akses', accessor: (m) => m.accessLevel },
            { header: 'Total Hlm', accessor: (m) => m.totalPages },
          ],
        }}
      />

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={form.id ? 'Sunting Data Manuskrip' : 'Daftarkan Manuskrip Kuno Baru'}
        description="Catat identitas kodikologi, bahan, kondisi fisik, kolofon, dan status konservasi."
        size="xl"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block font-semibold text-fg-secondary">
              Kode Inventaris
              <input
                required
                value={form.inventoryCode}
                onChange={(e) => setForm({ ...form, inventoryCode: e.target.value })}
                placeholder="NT-10483"
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-mono font-normal text-fg outline-none focus:border-brand"
              />
            </label>
            <label className="block font-semibold text-fg-secondary">
              Slug URL
              <input
                required
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                placeholder="syarh-hikam-pegon-jawa"
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-mono font-normal text-fg outline-none focus:border-brand"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block font-semibold text-fg-secondary">
              Judul Latin
              <input
                required
                value={form.title}
                onChange={(e) => {
                  const title = e.target.value;
                  setForm((f) => ({
                    ...f,
                    title,
                    slug: f.id ? f.slug : slugify(title),
                  }));
                }}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
            <label className="block font-semibold text-fg-secondary">
              Judul Arab / Pegon
              <input
                dir="rtl"
                lang="ar"
                value={form.arabicTitle}
                onChange={(e) => setForm({ ...form, arabicTitle: e.target.value })}
                className="font-arab mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 text-right text-sm font-normal text-fg outline-none focus:border-brand"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block font-semibold text-fg-secondary">
              Pengarang (Relasi Ulama)
              <select
                value={form.authorUlamaId}
                onChange={(e) => setForm({ ...form, authorUlamaId: e.target.value })}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-2.5 font-normal text-fg outline-none focus:border-brand"
              >
                <option value="">(Tidak tertaut)</option>
                {ulamaOptions.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName}
                  </option>
                ))}
              </select>
            </label>
            <label className="block font-semibold text-fg-secondary">
              Pemilik Koleksi
              <input
                required
                value={form.collectionOwner}
                onChange={(e) => setForm({ ...form, collectionOwner: e.target.value })}
                placeholder="Pesantren / Kolektor"
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
            <label className="block font-semibold text-fg-secondary">
              Aksara
              <select
                value={form.scriptType}
                onChange={(e) =>
                  setForm({
                    ...form,
                    scriptType: e.target.value as AdminManuscriptRow['scriptType'],
                  })
                }
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-2.5 font-normal text-fg outline-none focus:border-brand"
              >
                <option value="pegon">Arab Pegon</option>
                <option value="arab">Arab Klasik</option>
                <option value="jawi">Aksara Jawi</option>
                <option value="carakan">Carakan / Jawa</option>
              </select>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block font-semibold text-fg-secondary">
              Bahan
              <input
                required
                value={form.material}
                onChange={(e) => setForm({ ...form, material: e.target.value })}
                placeholder="Dluwang / Eropa"
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
            <label className="block font-semibold text-fg-secondary">
              Dimensi (pxl)
              <input
                value={form.dimensions}
                onChange={(e) => setForm({ ...form, dimensions: e.target.value })}
                placeholder="21 × 15 cm"
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
            <label className="block font-semibold text-fg-secondary">
              Jumlah Halaman
              <input
                type="number"
                min={0}
                value={form.totalPages}
                onChange={(e) => setForm({ ...form, totalPages: Number(e.target.value) })}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block font-semibold text-fg-secondary">
              Kondisi Fisik
              <input
                required
                value={form.physicalCondition}
                onChange={(e) => setForm({ ...form, physicalCondition: e.target.value })}
                placeholder="Baik / Rapuh / Tergigit rayap"
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
            <label className="block font-semibold text-fg-secondary">
              Status Konservasi
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as AdminManuscriptRow['status'] })
                }
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-2.5 font-normal text-fg outline-none focus:border-brand"
              >
                <option value="pending">Menunggu</option>
                <option value="verified">Terverifikasi</option>
                <option value="restoration">Restorasi</option>
                <option value="digital">Terdigitalisasi</option>
              </select>
            </label>
            <label className="block font-semibold text-fg-secondary">
              Level Akses
              <select
                value={form.accessLevel}
                onChange={(e) =>
                  setForm({
                    ...form,
                    accessLevel: e.target.value as AdminManuscriptRow['accessLevel'],
                  })
                }
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-2.5 font-normal text-fg outline-none focus:border-brand"
              >
                <option value="public">Publik</option>
                <option value="researcher">Peneliti Terdaftar</option>
              </select>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block font-semibold text-fg-secondary">
              Catatan Tinta / Rubrikasi
              <input
                value={form.inkNotes}
                onChange={(e) => setForm({ ...form, inkNotes: e.target.value })}
                placeholder="Tinta hitam & rubrikasi merah"
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
            <label className="block font-semibold text-fg-secondary">
              R2 Cover Key (opsional)
              <input
                value={form.coverKey}
                onChange={(e) => setForm({ ...form, coverKey: e.target.value })}
                placeholder="media/manuscripts/..."
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-mono font-normal text-fg outline-none focus:border-brand"
              />
            </label>
          </div>

          <label className="block font-semibold text-fg-secondary">
            Kolofon / Catatan Penyalin
            <textarea
              rows={3}
              value={form.colophon}
              onChange={(e) => setForm({ ...form, colophon: e.target.value })}
              placeholder="Transkripsi kolofon akhir naskah…"
              className="mt-1 w-full rounded-xl border border-line bg-surface-soft p-3 font-normal text-fg outline-none focus:border-brand"
            />
          </label>

          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={isPending}>
              {form.id ? 'Simpan Perubahan' : 'Daftarkan Manuskrip'}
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
        title={`Hapus manuskrip "${deleteTarget?.inventoryCode ?? ''}"?`}
        description={`Entri "${deleteTarget?.title ?? ''}" beserta seluruh halaman scan terkait akan dihapus dari database.`}
        confirmLabel="Ya, Hapus Manuskrip"
        loading={isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
