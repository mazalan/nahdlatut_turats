'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { PenSquare, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { deleteEventAction, upsertEventAction } from '@/app/admin/modules-actions';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import type { AdminEventRow } from '@/lib/dal/admin-modules';
import { slugify } from '@/lib/format';

const TYPE_META: Readonly<Record<AdminEventRow['type'], { label: string; tone: BadgeTone }>> = {
  webinar: { label: 'Webinar', tone: 'sky' },
  workshop: { label: 'Workshop', tone: 'gold' },
  festival: { label: 'Festival', tone: 'emerald' },
};

interface FormState {
  id?: string;
  slug: string;
  title: string;
  type: AdminEventRow['type'];
  startAt: string;
  endAt: string;
  location: string;
  speakerNames: string;
  description: string;
  registrationUrl: string;
  quota: number;
  registeredCount: number;
  isOpen: boolean;
}

const EMPTY_FORM: FormState = {
  slug: '',
  title: '',
  type: 'webinar',
  startAt: '',
  endAt: '',
  location: '',
  speakerNames: '',
  description: '',
  registrationUrl: '',
  quota: 100,
  registeredCount: 0,
  isOpen: true,
};

function toLocalDatetimeInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AgendaManagerClient({
  initialItems,
  isDatabaseLive,
}: {
  initialItems: readonly AdminEventRow[];
  isDatabaseLive: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminEventRow | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  function openCreate(): void {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(row: AdminEventRow): void {
    setForm({
      id: row.id,
      slug: row.slug,
      title: row.title,
      type: row.type,
      startAt: toLocalDatetimeInput(row.startAt),
      endAt: toLocalDatetimeInput(row.endAt),
      location: row.location,
      speakerNames: row.speakerNames ?? '',
      description: row.description ?? '',
      registrationUrl: row.registrationUrl ?? '',
      quota: row.quota,
      registeredCount: row.registeredCount,
      isOpen: row.isOpen,
    });
    setModalOpen(true);
  }

  function handleSubmit(e: React.FormEvent): void {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertEventAction({
        ...form,
        slug: form.slug || slugify(form.title),
        startAt: form.startAt ? new Date(form.startAt).toISOString() : '',
        endAt: form.endAt ? new Date(form.endAt).toISOString() : null,
        speakerNames: form.speakerNames || null,
        description: form.description || null,
        registrationUrl: form.registrationUrl || null,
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
      const res = await deleteEventAction(target.id);
      if (res.ok) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.message);
      }
      setDeleteTarget(null);
    });
  }

  const columns: LegacyColumnDef<AdminEventRow, unknown>[] = [
    {
      accessorKey: 'title',
      header: 'Agenda',
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-fg">{row.original.title}</p>
          <p className="text-[11px] text-fg-muted">{row.original.location}</p>
        </div>
      ),
    },
    {
      accessorKey: 'type',
      header: 'Tipe',
      cell: ({ row }) => {
        const st = TYPE_META[row.original.type];
        return <Badge tone={st.tone}>{st.label}</Badge>;
      },
    },
    {
      accessorKey: 'startAt',
      header: 'Waktu Mulai',
      cell: ({ row }) => (
        <span className="whitespace-nowrap tabular-nums text-fg-secondary">
          {new Date(row.original.startAt).toLocaleString('id-ID', {
            dateStyle: 'medium',
            timeStyle: 'short',
          })}
        </span>
      ),
    },
    {
      accessorKey: 'registeredCount',
      header: 'Peserta',
      cell: ({ row }) => (
        <span className="tabular-nums text-fg-secondary">
          {row.original.registeredCount} / {row.original.quota || '∞'}
        </span>
      ),
    },
    {
      accessorKey: 'isOpen',
      header: 'Pendaftaran',
      cell: ({ row }) => (
        <Badge tone={row.original.isOpen ? 'emerald' : 'neutral'} dot>
          {row.original.isOpen ? 'Buka' : 'Tutup'}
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
          Tambah Agenda
        </Button>
      </div>

      <DataTable
        data={[...initialItems]}
        columns={columns}
        searchPlaceholder="Cari judul agenda, lokasi, atau pembicara…"
        emptyTitle="Belum ada agenda Turats Center"
        emptyDescription='Klik "Tambah Agenda" untuk menjadwalkan webinar, workshop, atau festival.'
        csvExport={{
          fileName: 'agenda-turats-center',
          columns: [
            { header: 'Judul', accessor: (e) => e.title },
            { header: 'Tipe', accessor: (e) => e.type },
            { header: 'Mulai', accessor: (e) => e.startAt },
            { header: 'Selesai', accessor: (e) => e.endAt ?? '' },
            { header: 'Lokasi', accessor: (e) => e.location },
            { header: 'Pembicara', accessor: (e) => e.speakerNames ?? '' },
            { header: 'Kuota', accessor: (e) => e.quota },
            { header: 'Terdaftar', accessor: (e) => e.registeredCount },
            { header: 'Status', accessor: (e) => (e.isOpen ? 'Buka' : 'Tutup') },
          ],
        }}
      />

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={form.id ? 'Sunting Agenda' : 'Tambah Agenda Baru'}
        description="Kelola jadwal webinar, workshop filologi, dan festival Turats Center."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block font-semibold text-fg-secondary">
              Judul Agenda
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
              Slug
              <input
                required
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-mono font-normal text-fg outline-none focus:border-brand"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block font-semibold text-fg-secondary">
              Tipe Kegiatan
              <select
                value={form.type}
                onChange={(e) =>
                  setForm({ ...form, type: e.target.value as AdminEventRow['type'] })
                }
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-2.5 font-normal text-fg outline-none focus:border-brand"
              >
                <option value="webinar">Webinar</option>
                <option value="workshop">Workshop</option>
                <option value="festival">Festival</option>
              </select>
            </label>
            <label className="block font-semibold text-fg-secondary">
              Waktu Mulai
              <input
                type="datetime-local"
                required
                value={form.startAt}
                onChange={(e) => setForm({ ...form, startAt: e.target.value })}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-2.5 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
            <label className="block font-semibold text-fg-secondary">
              Waktu Selesai
              <input
                type="datetime-local"
                value={form.endAt}
                onChange={(e) => setForm({ ...form, endAt: e.target.value })}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-2.5 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block font-semibold text-fg-secondary">
              Lokasi / Zoom
              <input
                required
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Aula Pesantren / Daring Zoom"
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
            <label className="block font-semibold text-fg-secondary">
              Narasumber / Pembicara
              <input
                value={form.speakerNames}
                onChange={(e) => setForm({ ...form, speakerNames: e.target.value })}
                placeholder="Dr. Ahmad..., KH. ..."
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
          </div>

          <label className="block font-semibold text-fg-secondary">
            Tautan Pendaftaran (https:// atau /...)
            <input
              value={form.registrationUrl}
              onChange={(e) => setForm({ ...form, registrationUrl: e.target.value })}
              placeholder="https://..."
              className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
            />
          </label>

          <label className="block font-semibold text-fg-secondary">
            Deskripsi Agenda
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="mt-1 w-full rounded-xl border border-line bg-surface-soft p-3 font-normal text-fg outline-none focus:border-brand"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
            <label className="block font-semibold text-fg-secondary">
              Kuota
              <input
                type="number"
                min={0}
                value={form.quota}
                onChange={(e) => setForm({ ...form, quota: Number(e.target.value) })}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
            <label className="block font-semibold text-fg-secondary">
              Terdaftar
              <input
                type="number"
                min={0}
                value={form.registeredCount}
                onChange={(e) => setForm({ ...form, registeredCount: Number(e.target.value) })}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
              />
            </label>
            <label className="flex h-9 items-center gap-2 rounded-xl border border-line bg-surface-soft px-3 font-semibold text-fg-secondary">
              <input
                type="checkbox"
                checked={form.isOpen}
                onChange={(e) => setForm({ ...form, isOpen: e.target.checked })}
                className="h-4 w-4 accent-[#0c3b2e] dark:accent-[#2ea07d]"
              />
              Pendaftaran Buka
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={isPending}>
              {form.id ? 'Simpan Perubahan' : 'Buat Agenda'}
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
        title={`Hapus agenda "${deleteTarget?.title ?? ''}"?`}
        description="Agenda akan hilang dari jadwal publik /agenda dan Turats Center."
        confirmLabel="Ya, Hapus Agenda"
        loading={isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
