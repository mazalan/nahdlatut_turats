'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { PenSquare, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { deleteTeamMemberAction, upsertTeamMemberAction } from '@/app/admin/modules-actions';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import type { AdminTeamMemberRow } from '@/lib/dal/admin-modules';

interface FormState {
  id?: string;
  name: string;
  roleTitle: string;
  division: string;
  bio: string;
  email: string;
  photoKey: string;
  sortOrder: number;
  isActive: boolean;
}

const EMPTY_FORM: FormState = {
  name: '',
  roleTitle: '',
  division: 'Redaksi & Riset',
  bio: '',
  email: '',
  photoKey: '',
  sortOrder: 0,
  isActive: true,
};

export function TeamManagerClient({
  initialItems,
  isDatabaseLive,
}: {
  initialItems: readonly AdminTeamMemberRow[];
  isDatabaseLive: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminTeamMemberRow | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  function openCreate(): void {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(row: AdminTeamMemberRow): void {
    setForm({
      id: row.id,
      name: row.name,
      roleTitle: row.roleTitle,
      division: row.division,
      bio: row.bio ?? '',
      email: row.email ?? '',
      photoKey: row.photoKey ?? '',
      sortOrder: row.sortOrder,
      isActive: row.isActive,
    });
    setModalOpen(true);
  }

  function handleSubmit(e: React.FormEvent): void {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertTeamMemberAction({
        ...form,
        bio: form.bio || null,
        email: form.email || null,
        photoKey: form.photoKey || null,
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
      const res = await deleteTeamMemberAction(target.id);
      if (res.ok) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.message);
      }
      setDeleteTarget(null);
    });
  }

  const columns: LegacyColumnDef<AdminTeamMemberRow, unknown>[] = [
    {
      accessorKey: 'name',
      header: 'Anggota Tim',
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-fg">{row.original.name}</p>
          <p className="text-[11px] text-fg-muted">{row.original.email ?? '—'}</p>
        </div>
      ),
    },
    {
      accessorKey: 'roleTitle',
      header: 'Jabatan',
      cell: ({ row }) => <span className="text-fg-secondary">{row.original.roleTitle}</span>,
    },
    {
      accessorKey: 'division',
      header: 'Divisi',
      cell: ({ row }) => <Badge tone="gold">{row.original.division}</Badge>,
    },
    {
      accessorKey: 'sortOrder',
      header: 'Urutan',
      cell: ({ row }) => <span className="tabular-nums text-fg-muted">{row.original.sortOrder}</span>,
    },
    {
      accessorKey: 'isActive',
      header: 'Status',
      cell: ({ row }) => (
        <Badge tone={row.original.isActive ? 'emerald' : 'neutral'} dot>
          {row.original.isActive ? 'Aktif' : 'Nonaktif'}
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
            aria-label={`Hapus ${row.original.name}`}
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
          Tambah Anggota Tim
        </Button>
      </div>

      <DataTable
        data={[...initialItems]}
        columns={columns}
        searchPlaceholder="Cari nama, jabatan, atau divisi…"
        emptyTitle="Belum ada profil tim"
        emptyDescription='Klik "Tambah Anggota Tim" untuk mengisi halaman /tim.'
        csvExport={{
          fileName: 'profil-tim-nahdlatut-turats',
          columns: [
            { header: 'Nama', accessor: (t) => t.name },
            { header: 'Jabatan', accessor: (t) => t.roleTitle },
            { header: 'Divisi', accessor: (t) => t.division },
            { header: 'Email', accessor: (t) => t.email ?? '' },
            { header: 'Urutan', accessor: (t) => t.sortOrder },
            { header: 'Aktif', accessor: (t) => (t.isActive ? 'Ya' : 'Tidak') },
          ],
        }}
      />

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={form.id ? 'Sunting Profil Tim' : 'Tambah Anggota Tim Baru'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block font-semibold text-fg-secondary">
              Nama Lengkap &amp; Gelar
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
            <label className="block font-semibold text-fg-secondary">
              Jabatan
              <input
                required
                value={form.roleTitle}
                onChange={(e) => setForm({ ...form, roleTitle: e.target.value })}
                placeholder="Direktur Eksekutif / Pentashih Utama"
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block font-semibold text-fg-secondary">
              Divisi
              <input
                required
                value={form.division}
                onChange={(e) => setForm({ ...form, division: e.target.value })}
                placeholder="Pimpinan / Filologi / Teknologi"
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
            <label className="block font-semibold text-fg-secondary">
              Email (opsional)
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
          </div>

          <label className="block font-semibold text-fg-secondary">
            Biografi Singkat
            <textarea
              rows={3}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              className="mt-1 w-full rounded-xl border border-line bg-surface-soft p-3 font-normal text-fg outline-none focus:border-brand"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-[1fr_100px_auto] sm:items-end">
            <label className="block font-semibold text-fg-secondary">
              R2 Photo Key (opsional)
              <input
                value={form.photoKey}
                onChange={(e) => setForm({ ...form, photoKey: e.target.value })}
                placeholder="media/team/..."
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-mono font-normal text-fg outline-none focus:border-brand"
              />
            </label>
            <label className="block font-semibold text-fg-secondary">
              Urutan
              <input
                type="number"
                min={0}
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
            <label className="flex h-9 items-center gap-2 rounded-xl border border-line bg-surface-soft px-3 font-semibold text-fg-secondary">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="h-4 w-4 accent-[#0c3b2e] dark:accent-[#2ea07d]"
              />
              Aktif
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={isPending}>
              {form.id ? 'Simpan Perubahan' : 'Tambahkan Anggota'}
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
        title={`Hapus "${deleteTarget?.name ?? ''}" dari profil tim?`}
        description="Profil anggota akan segera dihapus dari halaman publik /tim."
        confirmLabel="Ya, Hapus Profil"
        loading={isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
