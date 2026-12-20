'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { CheckCircle2, Eye, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { reviewContributorApplicationAction } from '@/app/admin/modules-actions';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Modal';
import type { AdminContributorAppRow } from '@/lib/dal/admin-modules';

const STATUS_META: Readonly<
  Record<AdminContributorAppRow['status'], { label: string; tone: BadgeTone }>
> = {
  pending: { label: 'Menunggu', tone: 'amber' },
  review: { label: 'Ditinjau', tone: 'sky' },
  approved: { label: 'Disetujui', tone: 'emerald' },
  rejected: { label: 'Ditolak', tone: 'rose' },
};

export function ContributorsManagerClient({
  initialItems,
  isDatabaseLive,
}: {
  initialItems: readonly AdminContributorAppRow[];
  isDatabaseLive: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [statusFilter, setStatusFilter] = useState<'all' | AdminContributorAppRow['status']>('all');
  const [selected, setSelected] = useState<AdminContributorAppRow | null>(null);
  const [note, setNote] = useState('');
  const [confirmDecision, setConfirmDecision] = useState<'approved' | 'rejected' | null>(null);

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return [...initialItems];
    return initialItems.filter((i) => i.status === statusFilter);
  }, [initialItems, statusFilter]);

  function openDetail(app: AdminContributorAppRow): void {
    setSelected(app);
    setNote(app.reviewerNote ?? '');
  }

  function submitDecision(status: 'review' | 'approved' | 'rejected'): void {
    if (!selected) return;
    startTransition(async () => {
      const res = await reviewContributorApplicationAction({
        applicationId: selected.id,
        status,
        reviewerNote: note || null,
      });
      if (res.ok) {
        toast.success(res.message);
        setConfirmDecision(null);
        setSelected(null);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  const columns: LegacyColumnDef<AdminContributorAppRow, unknown>[] = [
    {
      accessorKey: 'fullName',
      header: 'Pemohon',
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-fg">{row.original.fullName}</p>
          <p className="text-[11px] text-fg-muted">{row.original.email}</p>
        </div>
      ),
    },
    {
      accessorKey: 'affiliation',
      header: 'Afiliasi / Wilayah',
      cell: ({ row }) => (
        <div>
          <p className="text-fg-secondary">{row.original.affiliation}</p>
          <p className="text-[11px] text-fg-muted">{row.original.focusRegion ?? '—'}</p>
        </div>
      ),
    },
    {
      accessorKey: 'scriptsReadable',
      header: 'Aksara',
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1">
          {row.original.scriptsReadable.slice(0, 3).map((s) => (
            <Badge key={s} tone="neutral">
              {s}
            </Badge>
          ))}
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
      id: 'actions',
      header: 'Kurasi',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Button variant="outline" size="sm" onClick={() => openDetail(row.original)}>
            <Eye className="h-3.5 w-3.5" />
            Tinjau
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

      <DataTable
        data={filtered}
        columns={columns}
        searchPlaceholder="Cari nama, email, atau afiliasi…"
        emptyTitle="Belum ada pengajuan kontributor"
        emptyDescription="Pendaftaran baru dari /kontributor/daftar akan masuk ke antrean ini."
        toolbarSlot={
          <select
            aria-label="Filter status pengajuan"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | AdminContributorAppRow['status'])
            }
            className="h-9 rounded-xl border border-line bg-surface px-3 text-xs text-fg outline-none focus:border-brand"
          >
            <option value="all">Semua Status ({initialItems.length})</option>
            <option value="pending">Menunggu</option>
            <option value="review">Ditinjau</option>
            <option value="approved">Disetujui</option>
            <option value="rejected">Ditolak</option>
          </select>
        }
        csvExport={{
          fileName: 'pengajuan-kontributor-nahdlatut-turats',
          columns: [
            { header: 'Nama', accessor: (a) => a.fullName },
            { header: 'Email', accessor: (a) => a.email },
            { header: 'Telepon', accessor: (a) => a.phone ?? '' },
            { header: 'Afiliasi', accessor: (a) => a.affiliation },
            { header: 'Wilayah Fokus', accessor: (a) => a.focusRegion ?? '' },
            { header: 'Keahlian', accessor: (a) => a.expertise.join('; ') },
            { header: 'Aksara', accessor: (a) => a.scriptsReadable.join('; ') },
            { header: 'Status', accessor: (a) => a.status },
            { header: 'Tanggal', accessor: (a) => a.createdAt },
          ],
        }}
      />

      <Drawer
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        title={selected?.fullName ?? 'Detail Pengajuan'}
        description="Tinjau keahlian, aksara yang dikuasai, dan motivasi sebelum menyetujui."
      >
        {selected ? (
          <div className="space-y-4 text-xs">
            <div className="space-y-1 rounded-xl border border-line bg-surface-soft p-3.5">
              <p className="text-fg-muted">{selected.email}</p>
              {selected.phone ? <p className="text-fg-muted">{selected.phone}</p> : null}
              <p className="font-semibold text-fg">{selected.affiliation}</p>
              {selected.focusRegion ? (
                <p className="text-fg-secondary">Fokus wilayah: {selected.focusRegion}</p>
              ) : null}
            </div>

            <div>
              <p className="mb-1.5 font-semibold text-fg">Keahlian</p>
              <div className="flex flex-wrap gap-1.5">
                {selected.expertise.map((ex) => (
                  <Badge key={ex} tone="emerald">
                    {ex}
                  </Badge>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 font-semibold text-fg">Aksara yang Dikuasai</p>
              <div className="flex flex-wrap gap-1.5">
                {selected.scriptsReadable.map((sc) => (
                  <Badge key={sc} tone="gold">
                    {sc}
                  </Badge>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1 font-semibold text-fg">Motivasi</p>
              <p className="rounded-xl border border-line bg-surface-soft p-3 leading-relaxed text-fg-secondary">
                {selected.motivation}
              </p>
            </div>

            <label className="block font-semibold text-fg-secondary">
              Catatan Reviewer (wajib jika menolak)
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Catatan hasil wawancara / verifikasi sampel naskah…"
                className="mt-1 w-full rounded-xl border border-line bg-surface-soft p-3 font-normal text-fg outline-none focus:border-brand"
              />
            </label>

            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                loading={isPending}
                onClick={() => submitDecision('review')}
              >
                Tandai Ditinjau
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={isPending}
                onClick={() => setConfirmDecision('rejected')}
              >
                <XCircle className="h-3.5 w-3.5" />
                Tolak
              </Button>
              <Button
                size="sm"
                className="flex-1"
                disabled={isPending}
                onClick={() => setConfirmDecision('approved')}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Setujui Kontributor
              </Button>
            </div>
          </div>
        ) : null}
      </Drawer>

      <ConfirmDialog
        open={confirmDecision !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmDecision(null);
        }}
        tone={confirmDecision === 'approved' ? 'info' : 'danger'}
        title={
          confirmDecision === 'approved'
            ? `Setujui "${selected?.fullName ?? ''}" sebagai Kontributor?`
            : `Tolak pengajuan "${selected?.fullName ?? ''}"?`
        }
        description={
          confirmDecision === 'approved'
            ? 'Jika akun user terhubung, sistem akan otomatis mempromosikan role standar menjadi "kontributor" (tidak pernah menurunkan admin yang lebih tinggi).'
            : 'Pastikan alasan penolakan sudah ditulis jelas pada catatan reviewer.'
        }
        confirmLabel={confirmDecision === 'approved' ? 'Ya, Setujui' : 'Ya, Tolak'}
        loading={isPending}
        onConfirm={() => {
          if (confirmDecision) submitDecision(confirmDecision);
        }}
      />
    </div>
  );
}
