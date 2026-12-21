'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Group, Panel, Separator } from 'react-resizable-panels';
import {
  ArrowLeft,
  BookCheck,
  BookMarked,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileDiff,
  ImagePlus,
  Keyboard,
  LayoutPanelLeft,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Save,
  ScrollText,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  publishDigitizationProjectAction,
  saveDigitizationPageAction,
} from '@/app/admin/digitize/actions';
import { AppearanceControl } from '@/components/ui/AppearanceControl';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import type { ApparatusNote } from '@/db/schema';
import type { DigitizationPageRow, DigitizationProjectSummary } from '@/lib/dal/digitization';
import {
  compressScanImageFile,
  splitPdfToWebpPages,
  type RenderedScanPage,
} from '@/lib/digitization/pdf-splitter';
import { composeUnifiedArabicText } from '@/lib/validators/digitization';
import { ManuscriptDeepViewer } from './ManuscriptDeepViewer';
import { TahqiqScholarDrawer, type ScholarDrawerTab } from './TahqiqScholarDrawer';
import { TahqiqVirtualKeyboard } from './TahqiqVirtualKeyboard';

interface DigitizeWorkspaceClientProps {
  initialProject: DigitizationProjectSummary;
  initialPages: DigitizationPageRow[];
  isR2Ready: boolean;
  visionModelLabel: string | null;
}

const PAGE_STATUS_DOT: Readonly<Record<DigitizationPageRow['status'], string>> = {
  queued: 'bg-fg-muted/45',
  processing: 'bg-amber-400 animate-pulse',
  ocr_done: 'bg-sky-500',
  reviewed: 'bg-emerald-600',
  failed: 'bg-rose-500',
};

const QUICK_PEGON_CHIPS = ['چ', 'ڠ', 'ڤ', 'گ', 'ڽ', '﴿ ﴾', '« »', '[بياض]', '[كذا]', 'اهـ'] as const;

const OCR_PROGRESS_STAGES = [
  { atSec: 0, label: 'Mengoptimalkan citra manuskrip & mengirim ke Vision AI…' },
  { atSec: 4, label: 'Membaca baris aksara Arab / Pegon & tanda baca…' },
  { atSec: 12, label: 'Memisahkan judul bab, matan, syarah & catatan kaki…' },
  { atSec: 26, label: 'Menyelesaikan penalaran model & menyusun JSON terstruktur…' },
  { atSec: 50, label: 'Model reasoning masih bekerja aktif — koneksi streaming tetap terhubung…' },
] as const;

function getOcrStageLabel(elapsedSec: number): string {
  let label: string = OCR_PROGRESS_STAGES[0].label;
  for (const step of OCR_PROGRESS_STAGES) {
    if (elapsedSec >= step.atSec) label = step.label;
  }
  return label;
}

function formatTimerClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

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

  // Editor state — Default is 1 long full-height RTL canvas!
  const firstPage = initialPages[0] ?? null;
  const initialUnified = firstPage
    ? (firstPage.unifiedTextAr ??
        composeUnifiedArabicText({
          headingAr: firstPage.headingAr,
          matanAr: firstPage.matanAr,
          syarahAr: firstPage.syarahAr,
          footnotesAr: firstPage.footnotesAr,
        }))
    : '';

  const [editorMode, setEditorMode] = useState<'unified' | 'structured'>('unified');
  const [unifiedTextAr, setUnifiedTextAr] = useState(initialUnified);
  const [headingAr, setHeadingAr] = useState(firstPage?.headingAr ?? '');
  const [matanAr, setMatanAr] = useState(firstPage?.matanAr ?? '');
  const [syarahAr, setSyarahAr] = useState(firstPage?.syarahAr ?? '');
  const [footnotesAr, setFootnotesAr] = useState(firstPage?.footnotesAr ?? '');
  const [catchwordAr, setCatchwordAr] = useState(firstPage?.catchwordAr ?? '');
  const [apparatusNotes, setApparatusNotes] = useState<ApparatusNote[]>(
    firstPage?.apparatusNotes ?? [],
  );
  const [uncertainWords, setUncertainWords] = useState<string[]>(firstPage?.uncertainWords ?? []);
  const [isDirty, setIsDirty] = useState(false);

  // Studio workspace chrome state
  const [fontSize, setFontSize] = useState(21);
  const [filmstripOpen, setFilmstripOpen] = useState(false);
  const [scholarDrawerTab, setScholarDrawerTab] = useState<ScholarDrawerTab | null>(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [mobilePane, setMobilePane] = useState<'scan' | 'editor'>('scan');
  const [selectedText, setSelectedText] = useState('');

  // Async states
  const [uploadingState, setUploadingState] = useState<{
    label: string;
    current: number;
    total: number;
  } | null>(null);
  const [queueRunning, setQueueRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{
    current: number;
    total: number;
    pageNumber: number;
  } | null>(null);
  const pauseRequestedRef = useRef(false);
  const ocrAbortRef = useRef<AbortController | null>(null);
  const [saving, setSaving] = useState(false);
  const [singleOcrBusy, setSingleOcrBusy] = useState(false);
  const [cropOcrBusy, setCropOcrBusy] = useState(false);
  const [ocrTick, setOcrTick] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);

  const isAnyOcrBusy = singleOcrBusy || cropOcrBusy || queueRunning;
  const ocrElapsedSec = isAnyOcrBusy ? ocrTick : 0;

  useEffect(() => {
    if (!isAnyOcrBusy) return;
    const startedAt = Date.now();
    const id = window.setInterval(() => {
      setOcrTick(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    }, 1000);
    return () => {
      window.clearInterval(id);
    };
  }, [isAnyOcrBusy]);

  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const unifiedTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activePage = useMemo(
    () => pages.find((p) => p.id === activePageId) ?? pages[0] ?? null,
    [activePageId, pages],
  );

  const activeIndex = useMemo(
    () => (activePage ? pages.findIndex((p) => p.id === activePage.id) : -1),
    [activePage, pages],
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
    const unified = page
      ? (page.unifiedTextAr ??
          composeUnifiedArabicText({
            headingAr: page.headingAr,
            matanAr: page.matanAr,
            syarahAr: page.syarahAr,
            footnotesAr: page.footnotesAr,
          }))
      : '';
    setUnifiedTextAr(unified);
    setHeadingAr(page?.headingAr ?? '');
    setMatanAr(page?.matanAr ?? '');
    setSyarahAr(page?.syarahAr ?? '');
    setFootnotesAr(page?.footnotesAr ?? '');
    setCatchwordAr(page?.catchwordAr ?? '');
    setApparatusNotes(page?.apparatusNotes ?? []);
    setUncertainWords(page?.uncertainWords ?? []);
    setSelectedText('');
    setIsDirty(false);
  }, []);

  const insertAtCursor = useCallback((snippet: string) => {
    const el = unifiedTextareaRef.current;
    if (!el || editorMode !== 'unified') {
      setUnifiedTextAr((prev) => `${prev}${snippet}`);
      setSyarahAr((prev) => `${prev}${snippet}`);
      setIsDirty(true);
      return;
    }
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const nextVal = `${el.value.slice(0, start)}${snippet}${el.value.slice(end)}`;
    setUnifiedTextAr(nextVal);
    setSyarahAr(nextVal);
    setIsDirty(true);
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  }, [editorMode]);

  const uploadSingleRenderedPage = async (
    rendered: RenderedScanPage,
  ): Promise<DigitizationPageRow | null> => {
    // Hybrid upload: prefer Local Storage endpoint when R2 isn't configured, or R2 presign when ready
    if (!isR2Ready) {
      const fd = new FormData();
      fd.append('projectId', project.id);
      fd.append('pageNumber', String(rendered.pageNumber));
      fd.append('file', rendered.blob, `page-${rendered.pageNumber}.webp`);
      const res = await fetch('/api/digitize/upload/local', {
        method: 'POST',
        body: fd,
      });
      const json = (await res.json()) as {
        page?: DigitizationPageRow | null;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error ?? `Gagal mengunggah halaman ${rendered.pageNumber}.`);
      }
      return json.page ?? null;
    }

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
    if (!confirmRes.ok) {
      throw new Error(confirm.error ?? `Validasi halaman ${rendered.pageNumber} ditolak.`);
    }
    return confirm.page ?? null;
  };

  async function handlePdfUpload(e: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const nextStart = pages.reduce((max, p) => Math.max(max, p.pageNumber), 0) + 1;
      setUploadingState({ label: 'Memecah PDF ke halaman WebP…', current: 0, total: 1 });
      const renderedList = await splitPdfToWebpPages(file, nextStart, (current, total) =>
        setUploadingState({ label: 'Merender halaman PDF…', current, total }),
      );

      const uploadedPages: DigitizationPageRow[] = [];
      for (let i = 0; i < renderedList.length; i += 1) {
        const item = renderedList[i]!;
        setUploadingState({
          label: 'Mengunggah scan halaman…',
          current: i + 1,
          total: renderedList.length,
        });
        const persisted = await uploadSingleRenderedPage(item);
        if (persisted) uploadedPages.push(persisted);
      }

      setPages((prev) => {
        const map = new Map(prev.map((p) => [p.pageNumber, p]));
        for (const p of uploadedPages) map.set(p.pageNumber, p);
        const sorted = Array.from(map.values()).sort((a, b) => a.pageNumber - b.pageNumber);
        if (!activePageId && sorted[0]) loadPageIntoEditor(sorted[0]);
        return sorted;
      });
      toast.success(`${uploadedPages.length} halaman PDF berhasil diunggah & siap OCR.`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Gagal memproses file PDF.');
    } finally {
      setUploadingState(null);
    }
  }

  async function handleImageFilesUpload(e: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    try {
      const startNum = pages.reduce((max, p) => Math.max(max, p.pageNumber), 0) + 1;
      const uploadedPages: DigitizationPageRow[] = [];

      for (let i = 0; i < files.length; i += 1) {
        setUploadingState({
          label: 'Mengompresi & mengunggah foto…',
          current: i + 1,
          total: files.length,
        });
        const rendered = await compressScanImageFile(files[i]!, startNum + i);
        const persisted = await uploadSingleRenderedPage(rendered);
        if (persisted) uploadedPages.push(persisted);
      }

      setPages((prev) => {
        const map = new Map(prev.map((p) => [p.pageNumber, p]));
        for (const p of uploadedPages) map.set(p.pageNumber, p);
        const sorted = Array.from(map.values()).sort((a, b) => a.pageNumber - b.pageNumber);
        if (!activePageId && sorted[0]) loadPageIntoEditor(sorted[0]);
        return sorted;
      });
      toast.success(`${uploadedPages.length} foto halaman berhasil diunggah.`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengunggah gambar scan.');
    } finally {
      setUploadingState(null);
    }
  }

  const runOcrForPage = useCallback(
    async (pageId: string): Promise<DigitizationPageRow | null> => {
      const controller = new AbortController();
      ocrAbortRef.current = controller;

      setPages((prev) =>
        prev.map((p) => (p.id === pageId ? { ...p, status: 'processing', errorMessage: null } : p)),
      );
      try {
        const res = await fetch('/api/digitize/ocr', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pageId }),
          signal: controller.signal,
        });
        const json = (await res.json()) as { page?: DigitizationPageRow; error?: string };
        if (!res.ok || !json.page) {
          const msg = json.error ?? 'Vision OCR gagal memproses halaman.';
          setPages((prev) =>
            prev.map((p) => (p.id === pageId ? { ...p, status: 'failed', errorMessage: msg } : p)),
          );
          throw new Error(msg);
        }

        const updated = json.page;
        setPages((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        if (activePage?.id === updated.id) {
          loadPageIntoEditor(updated);
        }
        return updated;
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          setPages((prev) =>
            prev.map((p) => (p.id === pageId ? { ...p, status: 'queued', errorMessage: null } : p)),
          );
          throw new Error('OCR dibatalkan.');
        }
        throw err;
      } finally {
        if (ocrAbortRef.current === controller) {
          ocrAbortRef.current = null;
        }
      }
    },
    [activePage, loadPageIntoEditor],
  );

  function handleCancelActiveOcr(): void {
    pauseRequestedRef.current = true;
    ocrAbortRef.current?.abort();
  }

  async function handleRunSingleOcr(): Promise<void> {
    if (!activePage) return;
    setOcrTick(0);
    setSingleOcrBusy(true);
    try {
      await runOcrForPage(activePage.id);
      toast.success(`OCR halaman ${activePage.pageNumber} selesai.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'OCR halaman gagal.';
      if (msg === 'OCR dibatalkan.') {
        toast.info('Proses OCR dibatalkan.');
      } else {
        toast.error(msg);
      }
    } finally {
      setSingleOcrBusy(false);
    }
  }

  async function handleCropOcr(croppedDataUrl: string): Promise<void> {
    if (!activePage) return;
    setOcrTick(0);
    setCropOcrBusy(true);
    try {
      const res = await fetch('/api/digitize/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'crop_ocr',
          projectId: project.id,
          pageId: activePage.id,
          scriptType: project.scriptType,
          croppedImageDataUrl: croppedDataUrl,
        }),
      });
      const json = (await res.json()) as { insertText?: string; error?: string };
      if (!res.ok || !json.insertText) {
        toast.error(json.error ?? 'OCR area potongan gagal.');
        return;
      }
      insertAtCursor(`\n${json.insertText}\n`);
      toast.success('Hasil Crop OCR berhasil disisipkan ke editor!');
    } catch {
      toast.error('Gagal memproses Crop OCR.');
    } finally {
      setCropOcrBusy(false);
    }
  }

  async function handleBatchOcr(): Promise<void> {
    const targets = pages.filter((p) => p.status === 'queued' || p.status === 'failed');
    if (targets.length === 0) {
      toast.info('Semua halaman sudah diproses OCR.');
      return;
    }
    setOcrTick(0);
    setQueueRunning(true);
    pauseRequestedRef.current = false;

    let okCount = 0;
    let failCount = 0;
    for (let i = 0; i < targets.length; i += 1) {
      const target = targets[i]!;
      if (pauseRequestedRef.current) break;
      setBatchProgress({ current: i + 1, total: targets.length, pageNumber: target.pageNumber });
      try {
        await runOcrForPage(target.id);
        okCount += 1;
      } catch {
        failCount += 1;
      }
    }
    setBatchProgress(null);
    setQueueRunning(false);
    toast.success(`Batch OCR selesai: ${okCount} berhasil, ${failCount} gagal.`);
  }

  const handleSavePage = useCallback(
    async (nextStatus: 'ocr_done' | 'reviewed', advanceNext = false): Promise<void> => {
      if (!activePage) return;
      setSaving(true);
      try {
        const finalUnified =
          editorMode === 'unified'
            ? unifiedTextAr
            : composeUnifiedArabicText({ headingAr, matanAr, syarahAr, footnotesAr });
        const finalSyarah = editorMode === 'unified' ? unifiedTextAr : syarahAr;

        const res = await saveDigitizationPageAction({
          pageId: activePage.id,
          headingAr: headingAr.trim() || null,
          matanAr: matanAr.trim() || null,
          syarahAr: finalSyarah.trim() || null,
          footnotesAr: footnotesAr.trim() || null,
          unifiedTextAr: finalUnified.trim() || null,
          catchwordAr: catchwordAr.trim() || null,
          apparatusNotes,
          uncertainWords,
          status: nextStatus,
        });

        if (!res.ok) {
          toast.error(res.message);
          return;
        }

        const updatedPage: DigitizationPageRow = {
          ...activePage,
          headingAr: headingAr.trim() || null,
          matanAr: matanAr.trim() || null,
          syarahAr: finalSyarah.trim() || null,
          footnotesAr: footnotesAr.trim() || null,
          unifiedTextAr: finalUnified.trim() || null,
          catchwordAr: catchwordAr.trim() || null,
          apparatusNotes,
          uncertainWords,
          status: nextStatus,
          errorMessage: null,
        };

        setPages((prev) => prev.map((p) => (p.id === updatedPage.id ? updatedPage : p)));
        setIsDirty(false);
        toast.success(res.message);

        if (advanceNext && activeIndex >= 0 && activeIndex < pages.length - 1) {
          loadPageIntoEditor(pages[activeIndex + 1] ?? null);
        }
      } finally {
        setSaving(false);
      }
    },
    [
      activeIndex,
      activePage,
      apparatusNotes,
      catchwordAr,
      editorMode,
      footnotesAr,
      headingAr,
      loadPageIntoEditor,
      matanAr,
      pages,
      syarahAr,
      uncertainWords,
      unifiedTextAr,
    ],
  );

  // Keyboard shortcuts: Ctrl/Cmd+S (save draft) & Ctrl/Cmd+Enter (mark reviewed & next page)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSavePage('ocr_done', false);
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        void handleSavePage('reviewed', true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSavePage]);

  async function executePublish(): Promise<void> {
    setPublishConfirmOpen(false);
    setPublishing(true);
    try {
      const res = await publishDigitizationProjectAction(project.id);
      if (res.ok && res.slug) {
        setProject((prev) => ({ ...prev, status: 'published', publishedBookSlug: res.slug ?? null }));
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    } finally {
      setPublishing(false);
    }
  }

  function handleHighlightUncertainWord(word: string): void {
    const el = unifiedTextareaRef.current;
    if (!el) return;
    const idx = el.value.indexOf(word);
    if (idx === -1) {
      toast.info(`Kata "${word}" tidak ditemukan di teks saat ini.`);
      return;
    }
    el.focus();
    el.setSelectionRange(idx, idx + word.length);
  }

  return (
    <div className="fixed inset-0 z-50 flex h-dvh w-screen flex-col overflow-hidden bg-canvas text-fg">
      {/* Hidden File Inputs */}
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
        onChange={(e) => void handleImageFilesUpload(e)}
      />

      {/* SLIM 48px TOP STUDIO COMMAND BAR */}
      <header className="z-30 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-line bg-surface px-3 text-xs shadow-xs">
        {/* Left: Back + Title + Filmstrip Toggle */}
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href="/admin/digitize"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-soft text-fg transition hover:border-brand hover:text-brand"
            title="Kembali ke daftar proyek digitalisasi"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          <button
            type="button"
            onClick={() => setFilmstripOpen((v) => !v)}
            title="Tampilkan / sembunyikan daftar halaman"
            className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition ${
              filmstripOpen
                ? 'border-brand bg-brand-soft text-brand'
                : 'border-line bg-surface-soft text-fg-secondary hover:text-fg'
            }`}
          >
            <LayoutPanelLeft className="h-4 w-4" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-serif truncate text-sm font-semibold text-fg">
                {project.titleLatin}
              </span>
              <span className="hidden rounded-full bg-brand-soft px-2 py-0.5 text-[9.5px] font-bold text-brand uppercase sm:inline">
                {project.scriptType}
              </span>
            </div>
            <p className="hidden truncate text-[10px] text-fg-muted md:block">
              {counts.reviewed}/{counts.total} sahih · {isR2Ready ? 'R2' : 'Lokal'} ·{' '}
              {visionModelLabel ?? 'AI belum aktif'}
            </p>
          </div>
        </div>

        {/* Center: Clean Page Navigator */}
        <div className="flex shrink-0 items-center gap-1 rounded-full border border-line bg-surface-soft px-1.5 py-0.5">
          <button
            type="button"
            disabled={activeIndex <= 0}
            onClick={() => loadPageIntoEditor(pages[activeIndex - 1] ?? null)}
            aria-label="Halaman sebelumnya"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-surface-elevated disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[68px] text-center font-mono text-[11px] font-bold text-fg">
            {activePage ? `Hal ${activePage.pageNumber}/${counts.total}` : '0 Hal'}
          </span>
          <button
            type="button"
            disabled={activeIndex < 0 || activeIndex >= pages.length - 1}
            onClick={() => loadPageIntoEditor(pages[activeIndex + 1] ?? null)}
            aria-label="Halaman berikutnya"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-surface-elevated disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Right: Upload, Batch OCR, Scholar Tools, Export, Publish */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            disabled={uploadingState !== null}
            onClick={() => pdfInputRef.current?.click()}
            title="Unggah file PDF kitab scan"
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface-soft px-2.5 text-[11px] font-semibold text-fg transition hover:border-brand disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5 text-brand" />
            <span className="hidden lg:inline">PDF</span>
          </button>

          <button
            type="button"
            disabled={uploadingState !== null}
            onClick={() => imageInputRef.current?.click()}
            title="Unggah foto halaman (JPG/PNG/WebP)"
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface-soft px-2.5 text-[11px] font-semibold text-fg transition hover:border-brand disabled:opacity-50"
          >
            <ImagePlus className="h-3.5 w-3.5 text-brand" />
            <span className="hidden lg:inline">Foto</span>
          </button>

          {queueRunning ? (
            <button
              type="button"
              onClick={() => {
                pauseRequestedRef.current = true;
              }}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-amber-500 px-2.5 text-[11px] font-bold text-white"
            >
              <Pause className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Jeda OCR</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={counts.queued + counts.failed === 0}
              onClick={() => void handleBatchOcr()}
              title="Jalankan antrean Vision OCR untuk halaman yang belum diproses"
              className="hidden h-8 cursor-pointer items-center gap-1 rounded-lg border border-gold-400/60 bg-accent-gold-soft px-2.5 text-[11px] font-bold text-fg transition hover:bg-gold-400/30 disabled:opacity-40 md:inline-flex"
            >
              <Play className="h-3.5 w-3.5 text-accent-gold" />
              <span>Batch OCR ({counts.queued + counts.failed})</span>
            </button>
          )}

          {/* Export Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setExportMenuOpen((v) => !v)}
              title="Ekspor edisi tahqiq (TEI-XML / Markdown / Cetak)"
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface-soft px-2.5 text-[11px] font-semibold text-fg hover:border-line-strong"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Ekspor</span>
            </button>
            {exportMenuOpen ? (
              <>
                <button
                  type="button"
                  aria-label="Tutup menu ekspor"
                  className="fixed inset-0 z-40 cursor-default"
                  onClick={() => setExportMenuOpen(false)}
                />
                <div className="absolute right-0 z-50 mt-1.5 w-48 rounded-xl border border-line bg-surface p-1 text-xs shadow-2xl">
                  <a
                    href={`/api/digitize/export?projectId=${project.id}&format=tei`}
                    onClick={() => setExportMenuOpen(false)}
                    className="block rounded-lg px-3 py-2 font-medium text-fg hover:bg-surface-elevated"
                  >
                    TEI-XML P5 (Standar Filologi)
                  </a>
                  <a
                    href={`/api/digitize/export?projectId=${project.id}&format=md`}
                    onClick={() => setExportMenuOpen(false)}
                    className="block rounded-lg px-3 py-2 font-medium text-fg hover:bg-surface-elevated"
                  >
                    Markdown + Hasyiyah (.md)
                  </a>
                  <a
                    href={`/api/digitize/export?projectId=${project.id}&format=html`}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => setExportMenuOpen(false)}
                    className="block rounded-lg px-3 py-2 font-medium text-fg hover:bg-surface-elevated"
                  >
                    Pratinjau Cetak Kitab (PDF)
                  </a>
                </div>
              </>
            ) : null}
          </div>

          {/* Toggle Scholar Drawer (AI & MCP / Apparatus / Kodikologi / Diff) */}
          <button
            type="button"
            onClick={() => setScholarDrawerTab((prev) => (prev ? null : 'ai'))}
            className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold transition ${
              scholarDrawerTab
                ? 'border-brand bg-brand text-brand-fg'
                : 'border-line bg-surface-soft text-fg hover:border-brand hover:text-brand'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Asisten Tahqiq</span>
          </button>

          <button
            type="button"
            disabled={publishing}
            onClick={() => setPublishConfirmOpen(true)}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-brand px-3 text-[11px] font-semibold text-brand-fg shadow-xs transition hover:bg-brand-hover disabled:opacity-50"
          >
            <BookCheck className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{publishing ? 'Menerbitkan…' : 'Terbitkan'}</span>
          </button>

          {project.publishedBookSlug ? (
            <Link
              href={`/kitab/${project.publishedBookSlug}`}
              target="_blank"
              title="Buka kitab terbit di Reader"
              className="hidden h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface-soft text-brand hover:border-brand xl:inline-flex"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          ) : null}

          <div className="hidden items-center gap-1 md:flex">
            <AppearanceControl className="h-8 w-8 rounded-lg" />
            <ThemeToggle className="h-8 w-8 rounded-lg" />
          </div>
        </div>
      </header>

      {/* Progress Strip when uploading PDF/Images */}
      {uploadingState ? (
        <div className="flex shrink-0 items-center justify-between bg-brand px-4 py-1.5 text-xs font-medium text-brand-fg">
          <span className="inline-flex items-center gap-2">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            {uploadingState.label}
          </span>
          <span className="font-mono">
            {uploadingState.current} / {uploadingState.total}
          </span>
        </div>
      ) : null}

      {/* Progress Strip when Batch OCR is running */}
      {queueRunning && batchProgress ? (
        <div className="relative flex shrink-0 items-center justify-between gap-3 overflow-hidden border-b border-gold-400/40 bg-emerald-950 px-4 py-1.5 text-xs text-white">
          <span className="inline-flex items-center gap-2 font-medium">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-gold-400" />
            <span>
              Batch OCR · Halaman {batchProgress.pageNumber} ({batchProgress.current}/
              {batchProgress.total})
            </span>
            <span className="hidden text-white/70 sm:inline">
              — {getOcrStageLabel(ocrElapsedSec)}
            </span>
          </span>
          <div className="flex items-center gap-2">
            <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[11px]">
              {formatTimerClock(ocrElapsedSec)}
            </span>
            <button
              type="button"
              onClick={handleCancelActiveOcr}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-white/15 px-2 py-0.5 text-[11px] font-semibold hover:bg-white/25"
            >
              <X className="h-3 w-3" />
              Hentikan
            </button>
          </div>
          <div className="absolute right-0 bottom-0 left-0 h-[2px] bg-white/10">
            <div className="ocr-progress-slide h-full w-1/3 bg-gradient-to-r from-transparent via-gold-400 to-transparent" />
          </div>
        </div>
      ) : null}

      {/* Mobile Pane Switcher */}
      <div className="grid grid-cols-2 border-b border-line bg-surface-soft p-1 text-xs md:hidden">
        <button
          type="button"
          onClick={() => setMobilePane('scan')}
          className={`rounded-lg py-1.5 font-semibold ${
            mobilePane === 'scan' ? 'bg-brand text-brand-fg' : 'text-fg-muted'
          }`}
        >
          Gambar Manuskrip
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('editor')}
          className={`rounded-lg py-1.5 font-semibold ${
            mobilePane === 'editor' ? 'bg-brand text-brand-fg' : 'text-fg-muted'
          }`}
        >
          Teks Tahqiq
        </button>
      </div>

      {/* MAIN STUDIO WORKSPACE BODY */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Optional Collapsible Left Filmstrip Rail */}
        {filmstripOpen ? (
          <aside className="flex h-full w-44 shrink-0 flex-col border-r border-line bg-surface-soft">
            <div className="border-b border-line px-3 py-2 text-[10.5px] font-bold tracking-wider text-fg-muted uppercase">
              Halaman ({counts.total})
            </div>
            <div className="flex-1 space-y-1.5 overflow-y-auto p-2">
              {pages.map((p) => {
                const active = activePage?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => loadPageIntoEditor(p)}
                    className={`flex w-full cursor-pointer items-center gap-2 rounded-xl border p-1.5 text-left transition ${
                      active
                        ? 'border-brand bg-brand-soft text-brand shadow-xs'
                        : 'border-line bg-surface hover:border-line-strong'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.imageUrl}
                      alt={`Scan halaman ${p.pageNumber}`}
                      className="h-12 w-9 shrink-0 rounded border border-line object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-xs font-bold">Hal {p.pageNumber}</p>
                      <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-fg-muted">
                        <span className={`h-2 w-2 rounded-full ${PAGE_STATUS_DOT[p.status]}`} />
                        {p.status}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        ) : null}

        {/* RESIZABLE 2-PANE STUDIO (Desktop md+) */}
        <div className="hidden min-h-0 flex-1 md:flex">
          <Group orientation="horizontal" id="nt-tahqiq-studio-split">
            {/* LEFT PANEL: Deep-Zoom Manuscript Lab */}
            <Panel defaultSize={48} minSize={26}>
              <ManuscriptDeepViewer
                imageUrl={activePage?.imageUrl ?? null}
                pageNumber={activePage?.pageNumber ?? null}
                cropBusy={cropOcrBusy}
                ocrScanning={singleOcrBusy || activePage?.status === 'processing'}
                ocrElapsedSec={ocrElapsedSec}
                onCropOcr={(dataUrl) => void handleCropOcr(dataUrl)}
              />
            </Panel>

            <Separator className="group relative w-1.5 cursor-col-resize bg-line transition-colors hover:bg-brand">
              <div className="absolute top-1/2 left-1/2 h-10 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg-muted/40 group-hover:bg-brand-fg" />
            </Separator>

            {/* RIGHT PANEL: Full-Height Long-Form RTL Transcription & Tahqiq Editor */}
            <Panel defaultSize={52} minSize={32}>
              <div className="flex h-full flex-col bg-surface">
                {/* Clean Editor Sub-Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-soft px-3 py-1.5 text-xs">
                  <div className="flex items-center gap-1 rounded-lg border border-line bg-surface p-0.5">
                    <button
                      type="button"
                      onClick={() => setEditorMode('unified')}
                      className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                        editorMode === 'unified'
                          ? 'bg-brand text-brand-fg'
                          : 'text-fg-muted hover:text-fg'
                      }`}
                    >
                      Naskah Penuh
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditorMode('structured')}
                      className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                        editorMode === 'structured'
                          ? 'bg-brand text-brand-fg'
                          : 'text-fg-muted hover:text-fg'
                      }`}
                    >
                      Matan · Syarah
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center rounded-lg border border-line bg-surface px-1">
                      <button
                        type="button"
                        onClick={() => setFontSize((s) => Math.max(15, s - 2))}
                        className="px-1.5 py-1 text-[10.5px] font-bold text-fg-secondary hover:text-fg"
                      >
                        A-
                      </button>
                      <span className="px-1 font-mono text-[10px] text-fg-muted">{fontSize}</span>
                      <button
                        type="button"
                        onClick={() => setFontSize((s) => Math.min(34, s + 2))}
                        className="px-1.5 py-1 text-[10.5px] font-bold text-fg-secondary hover:text-fg"
                      >
                        A+
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setKeyboardOpen((v) => !v)}
                      title="Keyboard Arab / Pegon / Jawi"
                      className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold transition ${
                        keyboardOpen
                          ? 'border-brand bg-brand-soft text-brand'
                          : 'border-line bg-surface text-fg-secondary hover:text-fg'
                      }`}
                    >
                      <Keyboard className="h-3.5 w-3.5" />
                      <span className="hidden lg:inline">Pegon</span>
                    </button>

                    <button
                      type="button"
                      disabled={!activePage || singleOcrBusy}
                      onClick={() => void handleRunSingleOcr()}
                      className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-gold-400/60 bg-accent-gold-soft px-2.5 text-[11px] font-bold text-fg transition hover:bg-gold-400/30 disabled:opacity-40"
                    >
                      {singleOcrBusy ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3 w-3" />
                      )}
                      OCR Hal Ini
                    </button>
                  </div>
                </div>

                {/* Quick Pegon & Philology Chips Strip */}
                <div className="flex flex-wrap items-center gap-1 border-b border-line bg-surface px-3 py-1.5">
                  {QUICK_PEGON_CHIPS.map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => insertAtCursor(sym)}
                      className="font-arab cursor-pointer rounded-md border border-line bg-surface-soft px-2 py-0.5 text-sm font-semibold text-fg transition hover:border-brand hover:bg-brand-soft hover:text-brand"
                    >
                      {sym}
                    </button>
                  ))}

                  <div className="ml-auto flex items-center gap-1">
                    {(
                      [
                        { id: 'ai', icon: Sparkles, label: 'Verifikasi MCP' },
                        { id: 'apparatus', icon: BookMarked, label: `Apparatus (${apparatusNotes.length})` },
                        { id: 'codicology', icon: ScrollText, label: 'Kodikologi' },
                        { id: 'diff', icon: FileDiff, label: 'Diff' },
                      ] as const
                    ).map((btn) => {
                      const Icon = btn.icon;
                      return (
                        <button
                          key={btn.id}
                          type="button"
                          onClick={() =>
                            setScholarDrawerTab((prev) => (prev === btn.id ? null : btn.id))
                          }
                          className={`inline-flex h-6 cursor-pointer items-center gap-1 rounded-md px-2 text-[10.5px] font-semibold transition ${
                            scholarDrawerTab === btn.id
                              ? 'bg-brand text-brand-fg'
                              : 'text-fg-muted hover:bg-surface-elevated hover:text-fg'
                          }`}
                        >
                          <Icon className="h-3 w-3" />
                          <span className="hidden xl:inline">{btn.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Uncertain Words Alert Bar (only when Vision AI flags blurry words) */}
                {uncertainWords.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5 border-b border-amber-300/40 bg-amber-50/70 px-3 py-1.5 text-[11px] dark:bg-amber-500/10">
                    <span className="font-bold text-amber-800 dark:text-amber-300">
                      Kata Ragu OCR:
                    </span>
                    {uncertainWords.map((w, i) => (
                      <button
                        key={`${w}-${i}`}
                        type="button"
                        lang="ar"
                        dir="rtl"
                        onClick={() => {
                          handleHighlightUncertainWord(w);
                          setSelectedText(w);
                          setScholarDrawerTab('ai');
                        }}
                        className="font-arab cursor-pointer rounded-full border border-amber-400/60 bg-surface px-2 py-0.5 text-xs font-semibold text-fg hover:border-brand"
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                ) : null}

                {/* Interactive Live OCR Progress Banner (Right Panel) */}
                {singleOcrBusy || cropOcrBusy || activePage?.status === 'processing' ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className="relative overflow-hidden border-b border-gold-400/40 bg-brand-soft/60 px-4 py-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand text-brand-fg shadow-xs">
                          <Sparkles className="h-3.5 w-3.5 animate-pulse" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate font-semibold text-fg">
                              {cropOcrBusy
                                ? 'Memindai area potongan (Crop OCR)…'
                                : `Vision AI memindai Halaman ${activePage?.pageNumber ?? ''}`}
                            </p>
                            {visionModelLabel ? (
                              <span className="hidden rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-fg-muted sm:inline">
                                {visionModelLabel}
                              </span>
                            ) : null}
                          </div>
                          <p className="truncate text-[11px] text-fg-secondary">
                            {getOcrStageLabel(ocrElapsedSec)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 font-mono text-[11px] font-semibold text-brand">
                          <Loader2 className="h-3 w-3 animate-spin" />
                          {formatTimerClock(ocrElapsedSec)}
                        </span>
                        {singleOcrBusy || queueRunning ? (
                          <button
                            type="button"
                            onClick={handleCancelActiveOcr}
                            className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-rose-300/60 bg-surface px-2.5 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/10"
                          >
                            <X className="h-3 w-3" />
                            Batalkan
                          </button>
                        ) : null}
                      </div>
                    </div>

                    {/* Smooth GPU sliding progress beam */}
                    <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-brand/15">
                      <div className="ocr-progress-slide h-full w-2/5 rounded-full bg-gradient-to-r from-brand via-gold-500 to-brand" />
                    </div>
                  </div>
                ) : null}

                {/* FULL-HEIGHT EDITOR BODY */}
                {editorMode === 'unified' ? (
                  <div className="relative flex min-h-0 flex-1 flex-col">
                    {(singleOcrBusy || activePage?.status === 'processing') &&
                    unifiedTextAr.trim().length === 0 ? (
                      <div
                        aria-hidden="true"
                        dir="rtl"
                        className="pointer-events-none absolute inset-0 z-10 flex flex-col gap-4 bg-surface/92 px-6 py-7 backdrop-blur-[1px]"
                      >
                        <div className="skeleton-shimmer h-6 w-2/5 rounded-lg" />
                        <div className="mt-2 space-y-3">
                          <div className="skeleton-shimmer h-4 w-full rounded" />
                          <div className="skeleton-shimmer h-4 w-11/12 rounded" />
                          <div className="skeleton-shimmer h-4 w-5/6 rounded" />
                          <div className="skeleton-shimmer h-4 w-full rounded" />
                          <div className="skeleton-shimmer h-4 w-3/4 rounded" />
                        </div>
                        <p className="mt-auto text-center text-[11px] text-fg-muted" dir="ltr">
                          Menunggu hasil transkripsi Arab/Pegon dari Vision AI…
                        </p>
                      </div>
                    ) : null}
                    <textarea
                      ref={unifiedTextareaRef}
                      dir="rtl"
                      lang="ar"
                      value={unifiedTextAr}
                      onChange={(e) => {
                        setUnifiedTextAr(e.target.value);
                        setSyarahAr(e.target.value);
                        setIsDirty(true);
                      }}
                      onSelect={(e) => {
                        const target = e.currentTarget;
                        const sel = target.value
                          .slice(target.selectionStart, target.selectionEnd)
                          .trim();
                        if (sel) setSelectedText(sel);
                      }}
                      style={{ fontSize: `${fontSize}px`, lineHeight: 2.05 }}
                      placeholder="Hasil OCR akan tampil di sini memanjang penuh dari atas ke bawah. Blok kalimat/hadis/kata buram lalu klik Verifikasi MCP untuk mengecek ke Shamela & Turath…"
                      className="font-arab min-h-0 w-full flex-1 resize-none bg-surface px-6 py-5 text-fg outline-none placeholder:text-base placeholder:text-fg-muted/60"
                    />
                  </div>
                ) : (
                  <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
                    <label className="block font-semibold text-fg-secondary">
                      Judul Bab / Fasal (opsional — otomatis menjadi Fihris)
                      <input
                        type="text"
                        dir="rtl"
                        lang="ar"
                        value={headingAr}
                        onChange={(e) => {
                          setHeadingAr(e.target.value);
                          setIsDirty(true);
                        }}
                        className="font-arab mt-1 h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-lg text-fg outline-none focus:border-brand"
                      />
                    </label>
                    <label className="block font-semibold text-fg-secondary">
                      Matan (opsional)
                      <textarea
                        dir="rtl"
                        lang="ar"
                        value={matanAr}
                        onChange={(e) => {
                          setMatanAr(e.target.value);
                          setIsDirty(true);
                        }}
                        className="font-arab mt-1 h-28 w-full rounded-xl border border-line bg-surface-soft p-3 text-lg leading-[1.95] text-fg outline-none focus:border-brand"
                      />
                    </label>
                    <label className="block font-semibold text-fg-secondary">
                      Syarah / Teks Utama
                      <textarea
                        dir="rtl"
                        lang="ar"
                        value={syarahAr}
                        onChange={(e) => {
                          setSyarahAr(e.target.value);
                          setIsDirty(true);
                        }}
                        className="font-arab mt-1 h-64 w-full rounded-xl border border-line bg-surface-soft p-3 text-lg leading-[2.0] text-fg outline-none focus:border-brand"
                      />
                    </label>
                    <label className="block font-semibold text-fg-secondary">
                      Hasyiyah / Catatan Kaki Bawaan Scan
                      <textarea
                        dir="rtl"
                        lang="ar"
                        value={footnotesAr}
                        onChange={(e) => {
                          setFootnotesAr(e.target.value);
                          setIsDirty(true);
                        }}
                        className="font-arab mt-1 h-24 w-full rounded-xl border border-line bg-surface-soft p-3 text-base leading-[1.8] text-fg outline-none focus:border-brand"
                      />
                    </label>
                  </div>
                )}

                {/* BOTTOM EDITOR FOOTER: Catchword (Ta'qibah) + Save / Verify Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-soft px-3 py-2 text-xs">
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5 text-[11px] font-medium text-fg-muted">
                      <span>التعقيبة:</span>
                      <input
                        type="text"
                        dir="rtl"
                        lang="ar"
                        value={catchwordAr}
                        onChange={(e) => {
                          setCatchwordAr(e.target.value);
                          setIsDirty(true);
                        }}
                        placeholder="Kata alihan..."
                        className="font-arab h-7 w-28 rounded-lg border border-line bg-surface px-2 text-sm text-fg outline-none focus:border-brand"
                      />
                    </label>
                    {isDirty ? (
                      <span className="text-[10.5px] font-semibold text-amber-600">
                        • Belum disimpan
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!activePage || saving}
                      onClick={() => void handleSavePage('ocr_done', false)}
                      title="Simpan draf (Ctrl+S)"
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[11.5px] font-semibold text-fg transition hover:border-line-strong disabled:opacity-40"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Simpan Draf
                    </button>
                    <button
                      type="button"
                      disabled={!activePage || saving}
                      onClick={() => void handleSavePage('reviewed', true)}
                      title="Tandai sahih & lanjut halaman berikutnya (Ctrl+Enter)"
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-brand px-4 text-[11.5px] font-semibold text-brand-fg shadow-xs transition hover:bg-brand-hover disabled:opacity-40"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Sahihkan &amp; Lanjut →
                    </button>
                  </div>
                </div>
              </div>
            </Panel>
          </Group>
        </div>

        {/* MOBILE VIEW (<md) */}
        <div className="flex min-h-0 flex-1 flex-col md:hidden">
          {mobilePane === 'scan' ? (
            <ManuscriptDeepViewer
              imageUrl={activePage?.imageUrl ?? null}
              pageNumber={activePage?.pageNumber ?? null}
              cropBusy={cropOcrBusy}
              ocrScanning={singleOcrBusy || activePage?.status === 'processing'}
              ocrElapsedSec={ocrElapsedSec}
              onCropOcr={(dataUrl) => void handleCropOcr(dataUrl)}
            />
          ) : (
            <div className="flex h-full flex-col bg-surface">
              {singleOcrBusy || activePage?.status === 'processing' ? (
                <div className="flex items-center justify-between gap-2 border-b border-gold-400/40 bg-brand-soft/60 px-3 py-2 text-[11px]">
                  <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-fg">
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-brand" />
                    <span className="truncate">{getOcrStageLabel(ocrElapsedSec)}</span>
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="font-mono font-bold text-brand">
                      {formatTimerClock(ocrElapsedSec)}
                    </span>
                    <button
                      type="button"
                      onClick={handleCancelActiveOcr}
                      className="rounded border border-rose-300 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              ) : null}
              <textarea
                dir="rtl"
                lang="ar"
                value={unifiedTextAr}
                onChange={(e) => {
                  setUnifiedTextAr(e.target.value);
                  setSyarahAr(e.target.value);
                  setIsDirty(true);
                }}
                style={{ fontSize: `${Math.max(17, fontSize - 2)}px`, lineHeight: 2 }}
                placeholder="Hasil OCR akan tampil penuh di sini…"
                className="font-arab flex-1 resize-none bg-surface p-4 text-fg outline-none"
              />
              <div className="flex items-center justify-between gap-2 border-t border-line bg-surface-soft p-2.5">
                <button
                  type="button"
                  disabled={!activePage || singleOcrBusy}
                  onClick={() => void handleRunSingleOcr()}
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-gold-400/60 bg-accent-gold-soft px-3 text-xs font-bold text-fg"
                >
                  OCR
                </button>
                <button
                  type="button"
                  disabled={!activePage || saving}
                  onClick={() => void handleSavePage('reviewed', true)}
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-brand text-xs font-semibold text-brand-fg"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Sahihkan &amp; Lanjut
                </button>
              </div>
            </div>
          )}
        </div>

        {/* COLLAPSIBLE RIGHT SCHOLAR DRAWER (AI+MCP, Apparatus, Codicology, Diff) */}
        {scholarDrawerTab ? (
          <TahqiqScholarDrawer
            activeTab={scholarDrawerTab}
            onChangeTab={setScholarDrawerTab}
            onClose={() => setScholarDrawerTab(null)}
            project={project}
            pageId={activePage?.id ?? null}
            selectedText={selectedText}
            pageText={unifiedTextAr}
            rawOcrSnapshot={activePage?.rawOcrSnapshot ?? ''}
            apparatusNotes={apparatusNotes}
            onChangeApparatus={(next) => {
              setApparatusNotes(next);
              setIsDirty(true);
            }}
            onInsertIntoEditor={insertAtCursor}
            onProjectCategoryChanged={(catId) =>
              setProject((prev) => ({ ...prev, categoryId: catId }))
            }
          />
        ) : null}
      </div>

      {/* Floating Arab / Pegon / Jawi Virtual Keyboard */}
      {keyboardOpen ? (
        <TahqiqVirtualKeyboard
          onInsert={insertAtCursor}
          onClose={() => setKeyboardOpen(false)}
        />
      ) : null}

      <ConfirmDialog
        open={publishConfirmOpen}
        onOpenChange={setPublishConfirmOpen}
        title="Terbitkan ke Maktabah Publik?"
        description={`Kitab "${project.titleLatin}" beserta seluruh teks dan catatan Apparatus Criticus akan diterbitkan ke Maktabah (kategori: ${project.categoryNameId}).`}
        confirmLabel="Ya, Terbitkan Sekarang"
        tone="info"
        onConfirm={() => void executePublish()}
      />
    </div>
  );
}
