'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ExternalLink, Plus, ScanText, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  createDigitizationProjectAction,
  deleteDigitizationProjectAction,
} from '@/app/admin/digitize/actions';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, StatCard } from '@/components/ui/Display';
import { Modal } from '@/components/ui/Modal';
import type { DigitizationProjectSummary } from '@/lib/dal/digitization';
import { MAKTABAH_CATEGORIES } from '@/lib/maktabah/categories';

interface DigitizeProjectsClientProps {
  isDatabaseLive: boolean;
  storageDriver: 'local' | 'r2';
  visionModelLabel: string | null;
  projects: DigitizationProjectSummary[];
}

const SCRIPT_LABELS: Readonly<Record<'arab' | 'pegon' | 'jawi', string>> = {
  arab: 'Arab Klasik',
  pegon: 'Arab Pegon',
  jawi: 'Aksara Jawi',
};

const STATUS_STYLE: Readonly<
  Record<'draft' | 'processing' | 'reviewing' | 'published', { label: string; tone: BadgeTone }>
> = {
  draft: { label: 'Draf', tone: 'neutral' },
  processing: { label: 'Memproses OCR', tone: 'amber' },
  reviewing: { label: 'Pentashihan', tone: 'sky' },
  published: { label: 'Terbit di Maktabah', tone: 'emerald' },
};

export function DigitizeProjectsClient({
  isDatabaseLive,
  storageDriver,
  visionModelLabel,
  projects,
}: DigitizeProjectsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DigitizationProjectSummary | null>(null);

  const [titleAr, setTitleAr] = useState('');
  const [titleLatin, setTitleLatin] = useState('');
  const [authorNameAr, setAuthorNameAr] = useState('');
  const [authorNameLatin, setAuthorNameLatin] = useState('');
  const [categoryId, setCategoryId] = useState('mcat-16');
  const [scriptType, setScriptType] = useState<'arab' | 'pegon' | 'jawi'>('arab');
  const [editionInfo, setEditionInfo] = useState('');

  const totals = projects.reduce(
    (acc, p) => {
      acc.pages += p.totalPages;
      acc.processed += p.processedPages;
      acc.reviewed += p.reviewedPages;
      if (p.status === 'published') acc.published += 1;
      return acc;
    },
    { pages: 0, processed: 0, reviewed: 0, published: 0 },
  );

  function handleCreate(e: React.FormEvent): void {
    e.preventDefault();
    startTransition(async () => {
      const res = await createDigitizationProjectAction({
        titleAr,
        titleLatin,
        authorNameAr,
        authorNameLatin,
        categoryId,
        scriptType,
        editionInfo: editionInfo.trim() || null,
      });
      if (res.ok && res.projectId) {
        toast.success(res.message);
        setModalOpen(false);
        router.push(`/admin/digitize/${res.projectId}`);
      } else {
        toast.error(res.message);
      }
    });
  }

  function confirmDelete(): void {
    if (!deleteTarget) return;
    const target = deleteTarget;
    startTransition(async () => {
      const res = await deleteDigitizationProjectAction(target.id);
      if (res.ok) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.message);
      }
      setDeleteTarget(null);
    });
  }

  return (
    <div className="space-y-6">
      {/* Status Readiness Banner (Local Storage is first-class — NEVER blocks on R2!) */}
      {!isDatabaseLive || !visionModelLabel ? (
        <div className="rounded-2xl border border-amber-300/70 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="space-y-1">
              <p className="font-semibold">Pemeriksaan Kesiapan Studio Digitalisasi:</p>
              <ul className="list-disc space-y-0.5 pl-4">
                {!isDatabaseLive ? (
                  <li>
                    Database PostgreSQL belum siap / jalankan migrasi terbaru:{' '}
                    <code className="font-mono font-semibold">bun run db:migrate</code>.
                  </li>
                ) : null}
                <li>
                  Penyimpanan scan aktif:{' '}
                  <strong>
                    {storageDriver === 'r2' ? 'Cloudflare R2' : 'Penyimpanan Lokal (Siap Pakai)'}
                  </strong>
                  {storageDriver === 'local' ? (
                    <>
                      {' '}
                      — dapat dipindah ke R2 kapan saja melalui{' '}
                      <Link href="/admin/settings" className="font-semibold underline">
                        Pengaturan Situs
                      </Link>
                      .
                    </>
                  ) : null}
                </li>
                {!visionModelLabel ? (
                  <li>
                    Model Vision AI belum aktif. Atur di{' '}
                    <Link href="/admin/settings/ai" className="font-semibold underline">
                      Pengaturan AI (/admin/settings/ai)
                    </Link>
                    .
                  </li>
                ) : null}
              </ul>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-emerald-700/25 bg-brand-soft px-4 py-3 text-xs text-fg">
          <strong>Siap Beroperasi:</strong> Penyimpanan{' '}
          <strong>{storageDriver === 'r2' ? 'Cloudflare R2' : 'Lokal (Hybrid)'}</strong> aktif ·
          Model Vision OCR: <code className="font-mono font-semibold">{visionModelLabel}</code>
        </div>
      )}

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Total Proyek" value={projects.length.toLocaleString('id-ID')} />
        <StatCard label="Scan Terunggah" value={totals.pages.toLocaleString('id-ID')} />
        <StatCard label="Selesai OCR" value={totals.processed.toLocaleString('id-ID')} />
        <StatCard label="Terbit di Maktabah" value={totals.published.toLocaleString('id-ID')} />
      </div>

      {/* Header Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-fg-muted">
          Ubah scan kitab tua, cetakan batu, &amp; manuskrip Pegon/Jawi menjadi kitab digital
          ter-tashih.
        </p>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Proyek Digitalisasi Baru
        </Button>
      </div>

      {/* Projects Grid */}
      {projects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-surface p-8">
          <EmptyState
            icon={<ScanText className="h-6 w-6" />}
            title="Belum ada proyek digitalisasi"
            description='Klik "Proyek Digitalisasi Baru" untuk mulai mengunggah PDF atau foto scan kitab.'
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => {
            const st = STATUS_STYLE[p.status];
            const pctOcr = p.totalPages > 0 ? Math.round((p.processedPages / p.totalPages) * 100) : 0;
            const pctRev = p.totalPages > 0 ? Math.round((p.reviewedPages / p.totalPages) * 100) : 0;
            return (
              <div
                key={p.id}
                className="flex flex-col justify-between rounded-2xl border border-line bg-surface p-5 shadow-xs transition hover:border-line-strong"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Badge tone={st.tone} dot>
                      {st.label}
                    </Badge>
                    <Badge tone="neutral">{SCRIPT_LABELS[p.scriptType]}</Badge>
                  </div>

                  <p
                    lang="ar"
                    dir="rtl"
                    className="font-arab mt-3 line-clamp-1 text-right text-xl font-bold text-fg"
                  >
                    {p.titleAr}
                  </p>
                  <h2 className="font-serif line-clamp-1 text-base font-semibold text-fg">
                    {p.titleLatin}
                  </h2>
                  <p className="mt-0.5 text-xs text-fg-muted">
                    {p.authorNameLatin} · {p.categoryNameId}
                  </p>

                  {/* Progress Bars */}
                  <div className="mt-4 space-y-2 text-[11px]">
                    <div>
                      <div className="mb-1 flex justify-between text-fg-muted">
                        <span>Progress OCR</span>
                        <span className="font-semibold text-fg tabular-nums">
                          {p.processedPages}/{p.totalPages} ({pctOcr}%)
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-surface-elevated">
                        <div
                          className="h-full rounded-full bg-gold-500 transition-all"
                          style={{ width: `${pctOcr}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-fg-muted">
                        <span>Tersahihkan (Tashih)</span>
                        <span className="font-semibold text-fg tabular-nums">
                          {p.reviewedPages}/{p.totalPages} ({pctRev}%)
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-surface-elevated">
                        <div
                          className="h-full rounded-full bg-emerald-600 transition-all"
                          style={{ width: `${pctRev}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-line pt-3">
                  <Link
                    href={`/admin/digitize/${p.id}`}
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand px-3 text-xs font-semibold text-brand-fg transition hover:bg-brand-hover"
                  >
                    <ScanText className="h-3.5 w-3.5" />
                    Buka Studio
                  </Link>
                  {p.publishedBookSlug ? (
                    <Link
                      href={`/kitab/${p.publishedBookSlug}`}
                      title="Lihat di Maktabah"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line text-fg transition hover:border-line-strong hover:bg-surface-elevated"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  ) : null}
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-9 w-9 border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/15"
                    disabled={isPending}
                    onClick={() => setDeleteTarget(p)}
                    aria-label={`Hapus proyek ${p.titleLatin}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Project Modal */}
      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Proyek Digitalisasi Kitab Baru"
        description="Siapkan metadata dasar sebelum mengunggah PDF multi-halaman atau foto scan."
        size="lg"
      >
        <form onSubmit={handleCreate} className="space-y-3.5 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-fg-secondary">Judul Arab</label>
              <input
                required
                dir="rtl"
                lang="ar"
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
                placeholder="سفينة النجاة"
                className="font-arab h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-base text-fg outline-none focus:border-brand"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-fg-secondary">Judul Latin</label>
              <input
                required
                value={titleLatin}
                onChange={(e) => setTitleLatin(e.target.value)}
                placeholder="Safinatun Najah"
                className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-fg outline-none focus:border-brand"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-fg-secondary">Pengarang Arab</label>
              <input
                required
                dir="rtl"
                lang="ar"
                value={authorNameAr}
                onChange={(e) => setAuthorNameAr(e.target.value)}
                placeholder="سالم بن سمير الحضرمي"
                className="font-arab h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-base text-fg outline-none focus:border-brand"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-fg-secondary">Pengarang Latin</label>
              <input
                required
                value={authorNameLatin}
                onChange={(e) => setAuthorNameLatin(e.target.value)}
                placeholder="Syaikh Salim bin Sumair"
                className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-fg outline-none focus:border-brand"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-fg-secondary">Disiplin Ilmu</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-fg outline-none focus:border-brand"
              >
                {MAKTABAH_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameId}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-fg-secondary">Jenis Aksara</label>
              <select
                value={scriptType}
                onChange={(e) => setScriptType(e.target.value as 'arab' | 'pegon' | 'jawi')}
                className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-fg outline-none focus:border-brand"
              >
                <option value="arab">Arab Klasik / Gundul</option>
                <option value="pegon">Arab Pegon (Jawa/Sunda/Madura)</option>
                <option value="jawi">Aksara Jawi Melayu</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-fg-secondary">
              Keterangan Edisi / Cetakan (opsional)
            </label>
            <input
              value={editionInfo}
              onChange={(e) => setEditionInfo(e.target.value)}
              placeholder="Cet. Batu Singapura 1320 H / Koleksi Pesantren ..."
              className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-fg outline-none focus:border-brand"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={isPending}>
              Buat &amp; Masuk Studio
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Project Confirmation */}
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        tone="danger"
        title={`Hapus proyek "${deleteTarget?.titleLatin ?? ''}"?`}
        description="Seluruh antrean scan halaman dan hasil transkripsi di proyek ini akan dihapus permanen. Tindakan ini tidak dapat dibatalkan."
        confirmLabel="Ya, Hapus Proyek"
        loading={isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
