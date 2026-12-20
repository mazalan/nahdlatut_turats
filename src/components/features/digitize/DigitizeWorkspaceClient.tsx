'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  BookCheck,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Save,
  Sparkles,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  publishDigitizationProjectAction,
  saveDigitizationPageAction,
} from '@/app/admin/digitize/actions';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { DigitizationPageRow, DigitizationProjectSummary } from '@/lib/dal/digitization';
import {
  compressScanImageFile,
  splitPdfToWebpPages,
  type RenderedScanPage,
} from '@/lib/digitization/pdf-splitter';

interface DigitizeWorkspaceClientProps {
  initialProject: DigitizationProjectSummary;
  initialPages: DigitizationPageRow[];
  isR2Ready: boolean;
  visionModelLabel: string | null;
}

const PAGE_STATUS_META: Readonly<
  Record<DigitizationPageRow['status'], { label: string; dot: string; badge: string }>
> = {
  queued: {
    label: 'Antre OCR',
    dot: 'bg-fg-muted/50',
    badge: 'bg-surface-elevated text-fg-secondary',
  },
  processing: { label: 'Memproses', dot: 'bg-amber-400 animate-pulse', badge: 'bg-amber-100 text-amber-900' },
  ocr_done: { label: 'Hasil OCR', dot: 'bg-sky-500', badge: 'bg-sky-100 text-sky-900' },
  reviewed: { label: 'Tersahihkan', dot: 'bg-emerald-600', badge: 'bg-emerald-soft text-emerald-900' },
  failed: { label: 'Gagal', dot: 'bg-red-500', badge: 'bg-red-100 text-red-800' },
};

export function DigitizeWorkspaceClient({
  initialProject,
  initialPages,
  isR2Ready,
  visionModelLabel,
}: DigitizeWorkspaceClientProps) {
  const router = useRouter();
  const [project, setProject] = useState(initialProject);
  const [pages, setPages] = useState<DigitizationPageRow[]>(initialPages);
  const [activePageId, setActivePageId] = useState<string | null>(initialPages[0]?.id ?? null);

  // Editor form state (always updated inside explicit event handlers — never sync setState in useEffect)
  const firstPage = initialPages[0] ?? null;
  const [headingAr, setHeadingAr] = useState(firstPage?.headingAr ?? '');
  const [matanAr, setMatanAr] = useState(firstPage?.matanAr ?? '');
  const [syarahAr, setSyarahAr] = useState(firstPage?.syarahAr ?? '');
  const [footnotesAr, setFootnotesAr] = useState(firstPage?.footnotesAr ?? '');
  const [uncertainWords, setUncertainWords] = useState<string[]>(firstPage?.uncertainWords ?? []);
  const [isDirty, setIsDirty] = useState(false);

  // Scan viewer controls
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [contrast, setContrast] = useState(110);
  const [brightness, setBrightness] = useState(100);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  // Mobile view switch
  const [mobilePane, setMobilePane] = useState<'scan' | 'editor'>('scan');

  // Upload & OCR queue state
  const [uploadingState, setUploadingState] = useState<{ label: string; current: number; total: number } | null>(null);
  const [queueRunning, setQueueRunning] = useState(false);
  const pauseRequestedRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [singleOcrBusy, setSingleOcrBusy] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const activePage = useMemo(
    () => pages.find((p) => p.id === activePageId) ?? pages[0] ?? null,
    [activePageId, pages],
  );

  const counts = useMemo(() => {
    let queued = 0;
    let ocrDone = 0;
    let reviewed = 0;
    let failed = 0;
    for (const p of pages) {
      if (p.status === 'queued') queued += 1;
      else if (p.status === 'ocr_done') ocrDone += 1;
      else if (p.status === 'reviewed') reviewed += 1;
      else if (p.status === 'failed') failed += 1;
    }
    return { queued, ocrDone, reviewed, failed, total: pages.length };
  }, [pages]);

  const loadPageIntoEditor = useCallback((page: DigitizationPageRow | null) => {
    setActivePageId(page?.id ?? null);
    setHeadingAr(page?.headingAr ?? '');
    setMatanAr(page?.matanAr ?? '');
    setSyarahAr(page?.syarahAr ?? '');
    setFootnotesAr(page?.footnotesAr ?? '');
    setUncertainWords(page?.uncertainWords ?? []);
    setIsDirty(false);
    setPan({ x: 0, y: 0 });
  }, []);

  const uploadSingleRenderedPage = async (rendered: RenderedScanPage): Promise<DigitizationPageRow | null> => {
    const presignRes = await fetch('/api/digitize/upload/presign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectId: project.id,
        pageNumber: rendered.pageNumber,
        mimeType: rendered.mimeType,
        sizeBytes: rendered.blob.size,
      }),
    });
    const presign = (await presignRes.json()) as {
      uploadUrl?: string;
      r2Key?: string;
      error?: string;
    };
    if (!presignRes.ok || !presign.uploadUrl || !presign.r2Key) {
      throw new Error(presign.error ?? `Gagal presign halaman ${rendered.pageNumber}.`);
    }

    const putRes = await fetch(presign.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': rendered.mimeType },
      body: rendered.blob,
    });
    if (!putRes.ok) {
      throw new Error(`Gagal mengunggah scan halaman ${rendered.pageNumber} ke R2.`);
    }

    const confirmRes = await fetch('/api/digitize/upload/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectId: project.id,
        pageNumber: rendered.pageNumber,
        r2Key: presign.r2Key,
        declaredMimeType: rendered.mimeType,
      }),
    });
    const confirm = (await confirmRes.json()) as {
      page?: DigitizationPageRow | null;
      error?: string;
    };
    if (!confirmRes.ok || !confirm.page) {
      throw new Error(confirm.error ?? `Verifikasi magic bytes halaman ${rendered.pageNumber} gagal.`);
    }
    return confirm.page;
  };

  async function handlePdfUpload(e: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFeedback(null);
    const nextPageNum = pages.reduce((max, p) => Math.max(max, p.pageNumber), 0) + 1;

    try {
      setUploadingState({ label: 'Memecah PDF di browser…', current: 0, total: 1 });
      const renderedPages = await splitPdfToWebpPages(file, nextPageNum, (cur, total) => {
        setUploadingState({ label: 'Merender halaman PDF ke WebP…', current: cur, total });
      });

      const added: DigitizationPageRow[] = [];
      for (let i = 0; i < renderedPages.length; i++) {
        const rp = renderedPages[i];
        if (!rp) continue;
        setUploadingState({
          label: 'Mengunggah scan ke Cloudflare R2…',
          current: i + 1,
          total: renderedPages.length,
        });
        const uploaded = await uploadSingleRenderedPage(rp);
        if (uploaded) added.push(uploaded);
      }

      if (added.length > 0) {
        setPages((prev) => {
          const map = new Map(prev.map((x) => [x.id, x]));
          for (const a of added) map.set(a.id, a);
          return Array.from(map.values()).sort((a, b) => a.pageNumber - b.pageNumber);
        });
        if (!activePageId && added[0]) loadPageIntoEditor(added[0]);
        setFeedback({ ok: true, message: `${added.length} halaman PDF berhasil dipecah & diunggah ke R2.` });
      }
    } catch (err: unknown) {
      setFeedback({
        ok: false,
        message: err instanceof Error ? err.message : 'Gagal memproses file PDF.',
      });
    } finally {
      setUploadingState(null);
    }
  }

  async function handleBatchImageUpload(e: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (files.length === 0) return;

    setFeedback(null);
    const startPageNum = pages.reduce((max, p) => Math.max(max, p.pageNumber), 0) + 1;

    try {
      const added: DigitizationPageRow[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file) continue;
        setUploadingState({
          label: 'Mengompresi & mengunggah foto scan…',
          current: i + 1,
          total: files.length,
        });
        const compressed = await compressScanImageFile(file, startPageNum + i);
        const uploaded = await uploadSingleRenderedPage(compressed);
        if (uploaded) added.push(uploaded);
      }

      if (added.length > 0) {
        setPages((prev) => {
          const map = new Map(prev.map((x) => [x.id, x]));
          for (const a of added) map.set(a.id, a);
          return Array.from(map.values()).sort((a, b) => a.pageNumber - b.pageNumber);
        });
        if (!activePageId && added[0]) loadPageIntoEditor(added[0]);
        setFeedback({ ok: true, message: `${added.length} gambar scan berhasil diunggah ke R2.` });
      }
    } catch (err: unknown) {
      setFeedback({
        ok: false,
        message: err instanceof Error ? err.message : 'Gagal mengunggah gambar scan.',
      });
    } finally {
      setUploadingState(null);
    }
  }

  const runOcrForPage = useCallback(
    async (pageId: string): Promise<DigitizationPageRow | null> => {
      setPages((prev) =>
        prev.map((p) => (p.id === pageId ? { ...p, status: 'processing', errorMessage: null } : p)),
      );
      try {
        const res = await fetch('/api/digitize/ocr', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pageId }),
        });
        const json = (await res.json()) as {
          page?: DigitizationPageRow | null;
          error?: string;
        };
        if (!res.ok || !json.page) {
          const errMsg = json.error ?? 'OCR gagal.';
          setPages((prev) =>
            prev.map((p) =>
              p.id === pageId ? { ...p, status: 'failed', errorMessage: errMsg } : p,
            ),
          );
          return null;
        }
        const updated = json.page;
        setPages((prev) => prev.map((p) => (p.id === pageId ? updated : p)));
        if (activePageId === pageId) {
          loadPageIntoEditor(updated);
        }
        return updated;
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : 'Koneksi OCR gagal.';
        setPages((prev) =>
          prev.map((p) => (p.id === pageId ? { ...p, status: 'failed', errorMessage: errMsg } : p)),
        );
        return null;
      }
    },
    [activePageId, loadPageIntoEditor],
  );

  async function handleRunBatchOcr(onlyFailed = false): Promise<void> {
    if (queueRunning) {
      pauseRequestedRef.current = true;
      return;
    }

    const targets = pages.filter((p) =>
      onlyFailed ? p.status === 'failed' : p.status === 'queued' || p.status === 'failed',
    );
    if (targets.length === 0) {
      setFeedback({ ok: true, message: 'Tidak ada halaman dalam antrean OCR.' });
      return;
    }

    setFeedback(null);
    pauseRequestedRef.current = false;
    setQueueRunning(true);

    let okCount = 0;
    let failCount = 0;

    for (const target of targets) {
      if (pauseRequestedRef.current) {
        setFeedback({ ok: true, message: `Antrean dijeda (${okCount} berhasil, ${failCount} gagal).` });
        break;
      }
      const res = await runOcrForPage(target.id);
      if (res) okCount += 1;
      else failCount += 1;
    }

    if (!pauseRequestedRef.current) {
      setFeedback({
        ok: failCount === 0,
        message: `Antrean OCR selesai: ${okCount} halaman berhasil, ${failCount} gagal.`,
      });
    }
    setQueueRunning(false);
  }

  const handleSave = useCallback(
    async (targetStatus: 'ocr_done' | 'reviewed', advanceNext = false): Promise<void> => {
      if (!activePage) return;
      setSaving(true);
      setFeedback(null);

      try {
        const res = await saveDigitizationPageAction({
          pageId: activePage.id,
          headingAr: headingAr.trim() || null,
          matanAr: matanAr.trim() || null,
          syarahAr: syarahAr.trim() || null,
          footnotesAr: footnotesAr.trim() || null,
          uncertainWords,
          status: targetStatus,
        });

        if (!res.ok) {
          setFeedback(res);
          return;
        }

        const nextPages = pages.map((p) =>
          p.id === activePage.id
            ? {
                ...p,
                headingAr: headingAr.trim() || null,
                matanAr: matanAr.trim() || null,
                syarahAr: syarahAr.trim() || null,
                footnotesAr: footnotesAr.trim() || null,
                uncertainWords,
                status: targetStatus,
              }
            : p,
        );
        setPages(nextPages);
        setIsDirty(false);
        setFeedback(res);

        if (advanceNext) {
          const idx = nextPages.findIndex((p) => p.id === activePage.id);
          const next = nextPages[idx + 1];
          if (next) loadPageIntoEditor(next);
        }
      } finally {
        setSaving(false);
      }
    },
    [activePage, footnotesAr, headingAr, loadPageIntoEditor, matanAr, pages, syarahAr, uncertainWords],
  );

  async function handleReOcrCurrent(): Promise<void> {
    if (!activePage) return;
    setSingleOcrBusy(true);
    setFeedback(null);
    const updated = await runOcrForPage(activePage.id);
    if (updated) {
      loadPageIntoEditor(updated);
      setFeedback({ ok: true, message: `Halaman ${activePage.pageNumber} selesai di-OCR ulang.` });
    } else {
      setFeedback({ ok: false, message: 'Gagal menjalankan OCR ulang. Periksa konfigurasi Vision AI.' });
    }
    setSingleOcrBusy(false);
  }

  async function confirmPublish(): Promise<void> {
    setPublishing(true);
    setFeedback(null);
    try {
      const res = await publishDigitizationProjectAction(project.id);
      setFeedback(res);
      if (res.ok) {
        toast.success(res.message);
        if (res.slug) {
          setProject((prev) => ({
            ...prev,
            status: 'published',
            publishedBookSlug: res.slug ?? prev.publishedBookSlug,
          }));
          router.refresh();
        }
      } else {
        toast.error(res.message);
      }
    } finally {
      setPublishing(false);
      setPublishConfirmOpen(false);
    }
  }

  // Keyboard shortcuts: Ctrl/Cmd+S (save draft), Ctrl/Cmd+Enter (mark reviewed & next)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent): void {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSave('ocr_done', false);
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        void handleSave('reviewed', true);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSave]);

  return (
    <div className="space-y-4">
      {/* Studio Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4 shadow-xs">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/admin/digitize"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line text-fg hover:bg-surface-elevated"
            aria-label="Kembali ke daftar proyek"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-serif truncate text-xl font-semibold text-fg">
                {project.titleLatin}
              </h1>
              <span className="rounded-full bg-surface-elevated px-2 py-0.5 text-[10px] font-semibold uppercase text-fg-muted">
                {project.scriptType}
              </span>
            </div>
            <p className="text-[11px] text-fg-muted">
              {counts.total} hlm · {counts.queued} antre · {counts.ocrDone} hasil OCR ·{' '}
              <strong className="text-brand">{counts.reviewed} tersahihkan</strong>
              {counts.failed > 0 ? (
                <span className="ml-1 font-semibold text-rose-600 dark:text-rose-400">
                  · {counts.failed} gagal
                </span>
              ) : null}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Hidden file inputs */}
          <input
            ref={pdfInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => void handlePdfUpload(e)}
          />
          <input
            ref={imageInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => void handleBatchImageUpload(e)}
          />

          <button
            type="button"
            disabled={!isR2Ready || Boolean(uploadingState)}
            onClick={() => pdfInputRef.current?.click()}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface-soft px-3 font-semibold text-fg hover:border-accent-gold disabled:opacity-45"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload PDF
          </button>

          <button
            type="button"
            disabled={!isR2Ready || Boolean(uploadingState)}
            onClick={() => imageInputRef.current?.click()}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface-soft px-3 font-semibold text-fg hover:border-accent-gold disabled:opacity-45"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            Upload Scan
          </button>

          <button
            type="button"
            disabled={!visionModelLabel || !isR2Ready || counts.total === 0}
            onClick={() => void handleRunBatchOcr(false)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 font-semibold transition disabled:opacity-45 ${
              queueRunning
                ? 'bg-amber-600 text-white hover:bg-amber-700'
                : 'bg-gold-500 text-emerald-950 hover:bg-gold-400'
            }`}
          >
            {queueRunning ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                Jeda OCR
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                Jalankan OCR
              </>
            )}
          </button>

          {counts.failed > 0 && !queueRunning ? (
            <button
              type="button"
              onClick={() => void handleRunBatchOcr(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3 font-semibold text-red-800 hover:bg-red-100"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry ({counts.failed})
            </button>
          ) : null}

          <button
            type="button"
            disabled={publishing || counts.total === 0}
            onClick={() => setPublishConfirmOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-4 font-semibold text-brand-fg hover:bg-brand-hover disabled:opacity-45"
          >
            {publishing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <BookCheck className="h-3.5 w-3.5" />
            )}
            Terbitkan ke Maktabah
          </button>

          {project.publishedBookSlug ? (
            <Link
              href={`/kitab/${project.publishedBookSlug}`}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-emerald-700 px-3 font-semibold text-emerald-900 hover:bg-emerald-soft/60"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Lihat Kitab
            </Link>
          ) : null}
        </div>
      </div>

      {/* Upload Progress Banner */}
      {uploadingState ? (
        <div className="rounded-xl border border-gold-400/50 bg-accent-gold-soft px-4 py-3 text-xs text-fg">
          <div className="mb-1.5 flex items-center justify-between font-semibold">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {uploadingState.label}
            </span>
            <span className="tabular-nums">
              {uploadingState.current}/{uploadingState.total}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface">
            <div
              className="h-full rounded-full bg-emerald-800 transition-all"
              style={{
                width: `${Math.round((uploadingState.current / Math.max(1, uploadingState.total)) * 100)}%`,
              }}
            />
          </div>
        </div>
      ) : null}

      {feedback ? (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-medium ${
            feedback.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-red-300 bg-red-50 text-red-800'
          }`}
        >
          <span>{feedback.message}</span>
        </div>
      ) : null}

      {/* Filmstrip Page Rail */}
      {pages.length > 0 ? (
        <div className="flex gap-2 overflow-x-auto rounded-xl border border-line bg-surface-soft p-2.5">
          {pages.map((p) => {
            const st = PAGE_STATUS_META[p.status];
            const selected = activePage?.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => loadPageIntoEditor(p)}
                className={`flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  selected
                    ? 'border-brand bg-brand text-brand-fg shadow-xs'
                    : 'border-line bg-surface text-fg-secondary hover:border-line-strong'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${st.dot}`} />
                <span>Hlm {p.pageNumber}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Empty State or Split-Screen Workspace */}
      {!activePage ? (
        <div className="rounded-2xl border border-dashed border-line bg-surface p-14 text-center">
          <Upload className="mx-auto mb-3 h-10 w-10 text-fg-muted opacity-50" />
          <h2 className="font-serif text-xl font-semibold text-fg">
            Unggah Scan Kitab Pertama
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-fg-muted">
            Pilih file <strong>PDF multi-halaman</strong> (otomatis dipecah menjadi gambar WebP di
            browser agar VPS tetap ringan) atau unggah <strong>banyak foto scan sekaligus</strong>.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile pane toggle */}
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-surface-soft p-1 text-xs font-semibold lg:hidden">
            <button
              type="button"
              onClick={() => setMobilePane('scan')}
              className={`cursor-pointer rounded-lg py-2 ${mobilePane === 'scan' ? 'bg-brand text-brand-fg' : 'text-fg-secondary'}`}
            >
              Scan Asli (Hlm {activePage.pageNumber})
            </button>
            <button
              type="button"
              onClick={() => setMobilePane('editor')}
              className={`cursor-pointer rounded-lg py-2 ${mobilePane === 'editor' ? 'bg-brand text-brand-fg' : 'text-fg-secondary'}`}
            >
              Editor Pentashihan
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* LEFT: Scan Viewer (Zoom, Pan, Rotate, Contrast, Brightness) */}
            <section
              className={`flex flex-col overflow-hidden rounded-2xl border border-line bg-[#1a1d1b] shadow-sm ${
                mobilePane === 'editor' ? 'hidden lg:flex' : 'flex'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#121614] px-3 py-2 text-[11px] text-parchment-50">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
                    className="inline-flex h-7 w-7 items-center justify-center rounded border border-white/15 hover:bg-white/10"
                    aria-label="Perkecil scan"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-[42px] text-center font-mono">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))))}
                    className="inline-flex h-7 w-7 items-center justify-center rounded border border-white/15 hover:bg-white/10"
                    aria-label="Perbesar scan"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRotation((r) => (r + 90) % 360)}
                    title="Putar 90°"
                    className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded border border-white/15 hover:bg-white/10"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(1);
                      setRotation(0);
                      setContrast(110);
                      setBrightness(100);
                      setPan({ x: 0, y: 0 });
                    }}
                    title="Reset tampilan scan"
                    className="inline-flex h-7 w-7 items-center justify-center rounded border border-white/15 hover:bg-white/10"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5">
                    <span className="opacity-75">Kontras</span>
                    <input
                      type="range"
                      min={50}
                      max={200}
                      value={contrast}
                      onChange={(e) => setContrast(Number(e.target.value))}
                      className="w-16 accent-[#d4b062]"
                    />
                  </label>
                  <label className="flex items-center gap-1.5">
                    <span className="opacity-75">Cahaya</span>
                    <input
                      type="range"
                      min={60}
                      max={160}
                      value={brightness}
                      onChange={(e) => setBrightness(Number(e.target.value))}
                      className="w-16 accent-[#d4b062]"
                    />
                  </label>
                </div>
              </div>

              <div
                className="relative flex h-[560px] cursor-grab items-center justify-center overflow-hidden active:cursor-grabbing lg:h-[680px]"
                onPointerDown={(e) => {
                  dragRef.current = {
                    active: true,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: pan.x,
                    origY: pan.y,
                  };
                }}
                onPointerMove={(e) => {
                  if (!dragRef.current.active) return;
                  setPan({
                    x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
                    y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
                  });
                }}
                onPointerUp={() => {
                  dragRef.current.active = false;
                }}
                onPointerLeave={() => {
                  dragRef.current.active = false;
                }}
              >
                {/* Using standard img here because R2 signed/dynamic URLs carry arbitrary aspect ratios and CSS pan/zoom filters */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activePage.imageUrl}
                  alt={`Scan halaman ${activePage.pageNumber}`}
                  draggable={false}
                  style={{
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rotation}deg)`,
                    filter: `contrast(${contrast}%) brightness(${brightness}%)`,
                  }}
                  className="max-h-full max-w-full select-none object-contain transition-transform duration-75"
                />
              </div>
            </section>

            {/* RIGHT: RTL Pentashihan Editor */}
            <section
              className={`flex flex-col rounded-2xl border border-line bg-surface p-4 shadow-xs sm:p-5 ${
                mobilePane === 'scan' ? 'hidden lg:flex' : 'flex'
              }`}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${PAGE_STATUS_META[activePage.status].badge}`}
                  >
                    {PAGE_STATUS_META[activePage.status].label}
                  </span>
                  {activePage.ocrModelUsed ? (
                    <span className="font-mono text-[10.5px] text-fg-muted">
                      {activePage.ocrModelUsed}
                    </span>
                  ) : null}
                  {isDirty ? (
                    <span className="text-[10.5px] font-semibold text-amber-600 dark:text-amber-400">
                      • Belum disimpan
                    </span>
                  ) : null}
                </div>

                <button
                  type="button"
                  disabled={singleOcrBusy || queueRunning || !visionModelLabel || !isR2Ready}
                  onClick={() => void handleReOcrCurrent()}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface-soft px-3 text-[11px] font-semibold text-fg hover:border-accent-gold disabled:opacity-45"
                >
                  {singleOcrBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-gold-600" />
                  )}
                  Re-OCR Halaman Ini
                </button>
              </div>

              {activePage.errorMessage ? (
                <div className="mb-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{activePage.errorMessage}</span>
                </div>
              ) : null}

              {/* Uncertain Words Review Pills */}
              {uncertainWords.length > 0 ? (
                <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs">
                  <p className="mb-1.5 font-semibold text-amber-950">
                    Kata Ragu Hasil OCR ({uncertainWords.length}) — klik untuk tandai sudah dicek:
                  </p>
                  <div dir="rtl" className="flex flex-wrap gap-1.5">
                    {uncertainWords.map((word, idx) => (
                      <button
                        key={`${word}-${idx}`}
                        type="button"
                        onClick={() => {
                          setUncertainWords((prev) => prev.filter((_, i) => i !== idx));
                          setIsDirty(true);
                        }}
                        className="font-arab cursor-pointer rounded-full border border-amber-300/70 bg-surface px-2.5 py-0.5 text-sm text-fg hover:bg-amber-500/15"
                      >
                        {word} ×
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="flex-1 space-y-3 text-xs">
                <div>
                  <label className="mb-1 block font-semibold text-fg-secondary">
                    Judul Bab / Fasal (otomatis masuk Fihris)
                  </label>
                  <input
                    dir="rtl"
                    lang="ar"
                    value={headingAr}
                    onChange={(e) => {
                      setHeadingAr(e.target.value);
                      setIsDirty(true);
                    }}
                    placeholder="باب الطهارة"
                    className="font-arab h-11 w-full rounded-lg border border-line bg-surface-soft px-3 text-right text-lg text-fg outline-none focus:border-brand"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-fg-secondary">
                    Blok Matan (opsional)
                  </label>
                  <textarea
                    dir="rtl"
                    lang="ar"
                    rows={3}
                    value={matanAr}
                    onChange={(e) => {
                      setMatanAr(e.target.value);
                      setIsDirty(true);
                    }}
                    placeholder="Teks matan terpisah jika ada…"
                    className="font-arab w-full rounded-lg border border-line bg-surface-soft p-3 text-right text-lg leading-[1.9] text-fg outline-none focus:border-brand"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-fg-secondary">
                    Syarah / Isi Utama Halaman
                  </label>
                  <textarea
                    dir="rtl"
                    lang="ar"
                    rows={8}
                    value={syarahAr}
                    onChange={(e) => {
                      setSyarahAr(e.target.value);
                      setIsDirty(true);
                    }}
                    placeholder="Hasil transkripsi isi kitab…"
                    className="font-arab w-full rounded-lg border border-line bg-surface-soft p-3 text-right text-lg leading-[2.0] text-fg outline-none focus:border-brand"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-fg-secondary">
                    Hasyiyah / Catatan Kaki (opsional)
                  </label>
                  <textarea
                    dir="rtl"
                    lang="ar"
                    rows={3}
                    value={footnotesAr}
                    onChange={(e) => {
                      setFootnotesAr(e.target.value);
                      setIsDirty(true);
                    }}
                    placeholder="(١) ..."
                    className="font-arab w-full rounded-lg border border-line bg-surface-soft p-3 text-right text-base leading-[1.85] text-fg outline-none focus:border-brand"
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                <span className="text-[10.5px] text-fg-muted">
                  Pintasan: <code>Ctrl+S</code> simpan · <code>Ctrl+Enter</code> sahihkan &amp; lanjut
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave('ocr_done', false)}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface-soft px-3.5 text-xs font-semibold text-fg hover:border-line-strong disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Simpan Draf
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave('reviewed', true)}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-brand px-4 text-xs font-semibold text-brand-fg hover:bg-brand-hover disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Sahihkan &amp; Lanjut
                  </button>
                </div>
              </div>
            </section>
          </div>
        </>
      )}
      <ConfirmDialog
        open={publishConfirmOpen}
        onOpenChange={setPublishConfirmOpen}
        tone="info"
        title={`Terbitkan "${project.titleLatin}" ke Maktabah?`}
        description="Seluruh halaman yang berisi teks akan langsung ditayangkan di katalog /kitab dengan tata letak kertas putih modern. Anda masih dapat menyempurnakan pentashihan di kemudian hari."
        confirmLabel="Ya, Terbitkan Sekarang"
        loading={publishing}
        onConfirm={confirmPublish}
      />
    </div>
  );
}
