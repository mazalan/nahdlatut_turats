'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  BookOpen,
  ExternalLink,
  Plus,
  ScanText,
  Trash2,
  X,
} from 'lucide-react';
import {
  createDigitizationProjectAction,
  deleteDigitizationProjectAction,
} from '@/app/admin/digitize/actions';
import type { DigitizationProjectSummary } from '@/lib/dal/digitization';
import { MAKTABAH_CATEGORIES } from '@/lib/maktabah/categories';

interface DigitizeProjectsClientProps {
  isDatabaseLive: boolean;
  isR2Ready: boolean;
  visionModelLabel: string | null;
  projects: DigitizationProjectSummary[];
}

const SCRIPT_LABELS: Readonly<Record<'arab' | 'pegon' | 'jawi', string>> = {
  arab: 'Arab Klasik',
  pegon: 'Arab Pegon',
  jawi: 'Aksara Jawi',
};

const STATUS_STYLE: Readonly<
  Record<'draft' | 'processing' | 'reviewing' | 'published', { label: string; cls: string }>
> = {
  draft: { label: 'Draf', cls: 'bg-parchment-200 text-ink-700' },
  processing: { label: 'Memproses OCR', cls: 'bg-amber-100 text-amber-900' },
  reviewing: { label: 'Pentashihan', cls: 'bg-sky-100 text-sky-900' },
  published: { label: 'Terbit di Maktabah', cls: 'bg-emerald-soft text-emerald-900' },
};

export function DigitizeProjectsClient({
  isDatabaseLive,
  isR2Ready,
  visionModelLabel,
  projects,
}: DigitizeProjectsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [modalOpen, setModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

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
    setFeedback(null);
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
      setFeedback(res);
      if (res.ok && res.projectId) {
        setModalOpen(false);
        router.push(`/admin/digitize/${res.projectId}`);
      }
    });
  }

  function handleDelete(projectId: string, title: string): void {
    if (!window.confirm(`Hapus proyek "${title}" beserta seluruh antrean scan halamannya?`)) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteDigitizationProjectAction(projectId);
      setFeedback(res);
      if (res.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* Status Readiness Banner */}
      {!isDatabaseLive || !isR2Ready || !visionModelLabel ? (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div className="space-y-1">
              <p className="font-semibold">Pemeriksaan Kesiapan Studio Digitalisasi:</p>
              <ul className="list-disc space-y-0.5 pl-4">
                {!isDatabaseLive ? (
                  <li>
                    Database PostgreSQL belum aktif / migrasi <code>0008</code> belum dijalankan.
                  </li>
                ) : null}
                {!isR2Ready ? (
                  <li>
                    Cloudflare R2 belum dikonfigurasi di <code>.env</code> (diperlukan untuk
                    menyimpan gambar scan WebP).
                  </li>
                ) : null}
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
        <div className="rounded-2xl border border-emerald-300/70 bg-emerald-soft/45 px-4 py-3 text-xs text-emerald-950">
          <strong>Siap Beroperasi:</strong> Cloudflare R2 terhubung · Model Vision OCR aktif:{' '}
          <code className="font-mono font-semibold">{visionModelLabel}</code>
        </div>
      )}

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Total Proyek', value: projects.length },
          { label: 'Scan Terunggah', value: totals.pages },
          { label: 'Selesai OCR', value: totals.processed },
          { label: 'Terbit di Maktabah', value: totals.published },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-parchment-300 bg-white p-4 shadow-xs"
          >
            <p className="text-[11px] font-medium text-ink-500">{stat.label}</p>
            <p className="mt-1 font-serif text-2xl font-semibold text-emerald-950 tabular-nums">
              {stat.value.toLocaleString('id-ID')}
            </p>
          </div>
        ))}
      </div>

      {feedback ? (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-red-300 bg-red-50 text-red-800'
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      {/* Header Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-ink-500">
          Ubah scan kitab tua, cetakan batu, &amp; manuskrip Pegon/Jawi menjadi kitab digital
          ter-tashih.
        </p>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-900 px-4 text-xs font-semibold text-parchment-50 shadow-xs transition hover:bg-emerald-800"
        >
          <Plus className="h-4 w-4" />
          Proyek Digitalisasi Baru
        </button>
      </div>

      {/* Projects Grid */}
      {projects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-parchment-300 bg-white p-12 text-center">
          <ScanText className="mx-auto mb-3 h-10 w-10 text-parchment-300" />
          <p className="text-sm font-semibold text-emerald-950">Belum ada proyek digitalisasi</p>
          <p className="mt-1 text-xs text-ink-500">
            Klik “Proyek Digitalisasi Baru” untuk mulai mengunggah PDF atau foto scan kitab.
          </p>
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
                className="flex flex-col justify-between rounded-2xl border border-parchment-300 bg-white p-5 shadow-xs transition hover:border-gold-400"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${st.cls}`}>
                      {st.label}
                    </span>
                    <span className="rounded-full border border-parchment-300 px-2 py-0.5 text-[10px] font-medium text-ink-500">
                      {SCRIPT_LABELS[p.scriptType]}
                    </span>
                  </div>

                  <p
                    lang="ar"
                    dir="rtl"
                    className="font-arab mt-3 line-clamp-1 text-right text-xl font-bold text-emerald-950"
                  >
                    {p.titleAr}
                  </p>
                  <h2 className="font-serif line-clamp-1 text-base font-semibold text-ink-900">
                    {p.titleLatin}
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-500">
                    {p.authorNameLatin} · {p.categoryNameId}
                  </p>

                  {/* Progress Bars */}
                  <div className="mt-4 space-y-2 text-[11px]">
                    <div>
                      <div className="mb-1 flex justify-between text-ink-500">
                        <span>Progress OCR</span>
                        <span className="font-semibold text-emerald-950 tabular-nums">
                          {p.processedPages}/{p.totalPages} ({pctOcr}%)
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-parchment-200">
                        <div
                          className="h-full rounded-full bg-gold-500 transition-all"
                          style={{ width: `${pctOcr}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-ink-500">
                        <span>Tersahihkan (Tashih)</span>
                        <span className="font-semibold text-emerald-950 tabular-nums">
                          {p.reviewedPages}/{p.totalPages} ({pctRev}%)
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-parchment-200">
                        <div
                          className="h-full rounded-full bg-emerald-700 transition-all"
                          style={{ width: `${pctRev}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-parchment-200 pt-3">
                  <Link
                    href={`/admin/digitize/${p.id}`}
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-900 px-3 text-xs font-semibold text-parchment-50 transition hover:bg-emerald-800"
                  >
                    <ScanText className="h-3.5 w-3.5" />
                    Buka Studio
                  </Link>
                  {p.publishedBookSlug ? (
                    <Link
                      href={`/kitab/${p.publishedBookSlug}`}
                      title="Lihat di Maktabah"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-parchment-300 text-emerald-900 hover:border-gold-400"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleDelete(p.id, p.titleLatin)}
                    title="Hapus proyek"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Project Modal */}
      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Buat Proyek Digitalisasi"
            className="w-full max-w-xl rounded-2xl border border-parchment-300 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-emerald-900" />
                <h2 className="font-serif text-xl font-semibold text-emerald-950">
                  Proyek Digitalisasi Kitab Baru
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-ink-500 hover:bg-parchment-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-3.5 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-ink-700">Judul Arab</label>
                  <input
                    required
                    dir="rtl"
                    lang="ar"
                    value={titleAr}
                    onChange={(e) => setTitleAr(e.target.value)}
                    placeholder="سفينة النجاة"
                    className="font-arab h-10 w-full rounded-lg border border-parchment-300 px-3 text-base outline-none focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-ink-700">Judul Latin</label>
                  <input
                    required
                    value={titleLatin}
                    onChange={(e) => setTitleLatin(e.target.value)}
                    placeholder="Safinatun Najah"
                    className="h-10 w-full rounded-lg border border-parchment-300 px-3 outline-none focus:border-emerald-700"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-ink-700">Pengarang Arab</label>
                  <input
                    required
                    dir="rtl"
                    lang="ar"
                    value={authorNameAr}
                    onChange={(e) => setAuthorNameAr(e.target.value)}
                    placeholder="سالم بن سمير الحضرمي"
                    className="font-arab h-10 w-full rounded-lg border border-parchment-300 px-3 text-base outline-none focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-ink-700">Pengarang Latin</label>
                  <input
                    required
                    value={authorNameLatin}
                    onChange={(e) => setAuthorNameLatin(e.target.value)}
                    placeholder="Syaikh Salim bin Sumair"
                    className="h-10 w-full rounded-lg border border-parchment-300 px-3 outline-none focus:border-emerald-700"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-ink-700">Disiplin Ilmu</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="h-10 w-full rounded-lg border border-parchment-300 bg-white px-3 outline-none focus:border-emerald-700"
                  >
                    {MAKTABAH_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameId}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-ink-700">Jenis Aksara</label>
                  <select
                    value={scriptType}
                    onChange={(e) => setScriptType(e.target.value as 'arab' | 'pegon' | 'jawi')}
                    className="h-10 w-full rounded-lg border border-parchment-300 bg-white px-3 outline-none focus:border-emerald-700"
                  >
                    <option value="arab">Arab Klasik / Gundul</option>
                    <option value="pegon">Arab Pegon (Jawa/Sunda/Madura)</option>
                    <option value="jawi">Aksara Jawi Melayu</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-ink-700">
                  Keterangan Edisi / Cetakan (opsional)
                </label>
                <input
                  value={editionInfo}
                  onChange={(e) => setEditionInfo(e.target.value)}
                  placeholder="Cet. Batu Singapura 1320 H / Koleksi Pesantren ..."
                  className="h-10 w-full rounded-lg border border-parchment-300 px-3 outline-none focus:border-emerald-700"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-parchment-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 rounded-lg border border-parchment-300 px-4 font-semibold text-ink-700 hover:bg-parchment-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-900 px-5 font-semibold text-parchment-50 hover:bg-emerald-800 disabled:opacity-50"
                >
                  {isPending ? 'Membuat…' : 'Buat & Masuk Studio'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
