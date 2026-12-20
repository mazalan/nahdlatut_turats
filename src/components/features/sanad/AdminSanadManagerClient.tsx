'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  createSanadEdgeAction,
  deleteSanadEdgeAction,
} from '@/app/admin/ulama/sanad/actions';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

interface UlamaOption {
  id: string;
  fullName: string;
}

interface SanadEdgeRow {
  id: string;
  teacherName: string;
  studentName: string;
  sanadField: string;
  sourceNote: string | null;
}

interface AdminSanadManagerProps {
  ulamaOptions: UlamaOption[];
  edges: SanadEdgeRow[];
}

export function AdminSanadManagerClient({ ulamaOptions, edges }: AdminSanadManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [teacherUlamaId, setTeacherUlamaId] = useState(ulamaOptions[0]?.id ?? '');
  const [studentUlamaId, setStudentUlamaId] = useState(ulamaOptions[1]?.id ?? '');
  const [sanadField, setSanadField] = useState('Fikih');
  const [sourceNote, setSourceNote] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<SanadEdgeRow | null>(null);

  function handleAdd(e: React.FormEvent<HTMLFormElement>): void {
    e.preventDefault();
    startTransition(async () => {
      const res = await createSanadEdgeAction({
        teacherUlamaId,
        studentUlamaId,
        sanadField,
        sourceNote,
      });
      if (res.ok) {
        toast.success(res.message);
        setSourceNote('');
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleConfirmDelete(): void {
    if (!deleteTarget) return;
    startTransition(async () => {
      const res = await deleteSanadEdgeAction(deleteTarget.id);
      setDeleteTarget(null);
      if (res.ok) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAdd}
        className="space-y-4 rounded-2xl border border-line bg-surface p-5 text-xs shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-lg font-semibold text-fg">
            Tambah Mata Rantai Sanad Baru
          </h2>
          <Link
            href="/peta-sanad"
            target="_blank"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline"
          >
            Lihat Kanvas Peta Sanad
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          <label className="block font-semibold text-fg-secondary">
            Guru (Masyayikh)
            <select
              value={teacherUlamaId}
              onChange={(e) => setTeacherUlamaId(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg"
            >
              {ulamaOptions.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName}
                </option>
              ))}
            </select>
          </label>

          <label className="block font-semibold text-fg-secondary">
            Murid (Penerus)
            <select
              value={studentUlamaId}
              onChange={(e) => setStudentUlamaId(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg"
            >
              {ulamaOptions.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName}
                </option>
              ))}
            </select>
          </label>

          <label className="block font-semibold text-fg-secondary">
            Bidang Sanad
            <input
              type="text"
              value={sanadField}
              onChange={(e) => setSanadField(e.target.value)}
              placeholder="Hadis / Fikih / Tasawuf"
              className="mt-1 h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg"
            />
          </label>

          <label className="block font-semibold text-fg-secondary">
            Catatan Sumber / Tsabat
            <input
              type="text"
              value={sourceNote}
              onChange={(e) => setSourceNote(e.target.value)}
              placeholder="Misal: Kifayatul Mustafid"
              className="mt-1 h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg"
            />
          </label>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="sm"
          loading={isPending}
          disabled={ulamaOptions.length < 2}
        >
          <Plus className="h-3.5 w-3.5" />
          Tambahkan Relasi Sanad
        </Button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-line bg-surface shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-surface-elevated text-[11px] font-semibold text-fg-secondary uppercase">
            <tr>
              <th className="px-4 py-3">Guru</th>
              <th className="px-2 py-3 text-center">→</th>
              <th className="px-4 py-3">Murid</th>
              <th className="px-4 py-3">Bidang</th>
              <th className="px-4 py-3">Sumber / Catatan</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {edges.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-fg-muted">
                  Belum ada relasi sanad di database. Tambahkan di formulir atas agar otomatis
                  tampil di <strong>/peta-sanad</strong>.
                </td>
              </tr>
            ) : (
              edges.map((row) => (
                <tr key={row.id} className="hover:bg-surface-soft">
                  <td className="px-4 py-3 font-semibold text-fg">{row.teacherName}</td>
                  <td className="px-2 py-3 text-center text-accent-gold">
                    <ArrowRight className="mx-auto h-3.5 w-3.5" />
                  </td>
                  <td className="px-4 py-3 font-semibold text-fg">{row.studentName}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10.5px] font-semibold text-brand">
                      {row.sanadField}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-fg-muted">{row.sourceNote ?? '—'}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(row)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted transition hover:bg-rose-500/15 hover:text-rose-600"
                      aria-label="Hapus relasi sanad"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Hapus Mata Rantai Sanad?"
        description={`Relasi "${deleteTarget?.teacherName ?? ''} → ${deleteTarget?.studentName ?? ''}" (${deleteTarget?.sanadField ?? ''}) akan dihapus.`}
        confirmLabel="Ya, Hapus"
        tone="danger"
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
