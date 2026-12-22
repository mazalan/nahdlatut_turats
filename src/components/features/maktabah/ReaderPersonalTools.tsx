'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bookmark,
  Check,
  Download,
  Heart,
  Highlighter,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  UserAnnotationItem,
  UserBookReaderState,
  UserBookmarkItem,
} from '@/lib/dal/maktabah-library';
import type { EditionCode } from '@/lib/maktabah/editions';
import type { HighlightColor } from '@/lib/validators/maktabah-library';

const COLOR_STYLES: Readonly<
  Record<HighlightColor, { label: string; swatch: string; bg: string }>
> = {
  yellow: {
    label: 'Kuning',
    swatch: 'bg-amber-300',
    bg: 'border-amber-300 bg-amber-50 dark:bg-amber-500/15',
  },
  green: {
    label: 'Hijau Faidah',
    swatch: 'bg-emerald-300',
    bg: 'border-emerald-300 bg-emerald-50 dark:bg-emerald-500/15',
  },
  blue: {
    label: 'Biru Rujukan',
    swatch: 'bg-sky-300',
    bg: 'border-sky-300 bg-sky-50 dark:bg-sky-500/15',
  },
  red: {
    label: 'Merah Penting',
    swatch: 'bg-rose-300',
    bg: 'border-rose-300 bg-rose-50 dark:bg-rose-500/15',
  },
};

interface ReaderPersonalToolsProps {
  bookId: string;
  bookSlug: string;
  editionCode: EditionCode;
  volumeNumber: number;
  currentPageNumber: number;
  maxPage: number;
  initialState: UserBookReaderState;
  annotations: UserAnnotationItem[];
  onAnnotationAdded: (ann: UserAnnotationItem) => void;
  onAnnotationRemoved: (id: string) => void;
  onJumpPage: (pageNum: number) => void;
}

export function ReaderPersonalTools({
  bookId,
  bookSlug,
  editionCode,
  volumeNumber,
  currentPageNumber,
  maxPage,
  initialState,
  annotations,
  onAnnotationAdded,
  onAnnotationRemoved,
  onJumpPage,
}: ReaderPersonalToolsProps) {
  const [isFavorite, setIsFavorite] = useState(initialState.isFavorite);
  const [isDownloaded, setIsDownloaded] = useState(initialState.isDownloaded);
  const [bookmarks, setBookmarks] = useState<UserBookmarkItem[]>(initialState.bookmarks);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'bookmarks' | 'highlights'>('bookmarks');

  const [dlProgress, setDlProgress] = useState<{ done: number; total: number } | null>(null);
  const [selectedSnippet, setSelectedSnippet] = useState('');
  const [selectedColor, setSelectedColor] = useState<HighlightColor>('yellow');
  const [noteDraft, setNoteDraft] = useState('');
  const [savingAnn, setSavingAnn] = useState(false);

  const activeBookmark = bookmarks.find(
    (b) => b.editionCode === editionCode && b.pageNumber === currentPageNumber,
  );

  // Listen to Arabic text selection inside reader for quick Stabilo + Ta'liq saving.
  useEffect(() => {
    const handleSelection = (): void => {
      const sel = window.getSelection();
      const text = sel?.toString().trim() ?? '';
      if (text.length >= 4 && text.length <= 1200 && /[\u0600-\u06FF]/.test(text)) {
        setSelectedSnippet(text);
      }
    };
    document.addEventListener('mouseup', handleSelection);
    document.addEventListener('touchend', handleSelection);
    return () => {
      document.removeEventListener('mouseup', handleSelection);
      document.removeEventListener('touchend', handleSelection);
    };
  }, []);

  // Debounced auto-save reading progress ribbon (pita pembatas otomatis).
  useEffect(() => {
    if (currentPageNumber < 1) return;
    const t = window.setTimeout(() => {
      void fetch('/api/maktabah/library', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId,
          action: 'progress',
          editionCode,
          volumeNumber,
          pageNumber: currentPageNumber,
        }),
      });
    }, 1800);
    return () => window.clearTimeout(t);
  }, [bookId, editionCode, volumeNumber, currentPageNumber]);

  async function toggleFavorite(): Promise<void> {
    const nextVal = !isFavorite;
    setIsFavorite(nextVal);
    const res = await fetch('/api/maktabah/library', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookId, action: 'favorite', value: nextVal }),
    });
    if (res.ok) {
      toast.success(nextVal ? 'Disimpan ke Favorit.' : 'Dihapus dari Favorit.');
    } else {
      setIsFavorite(!nextVal);
      toast.error('Gagal memperbarui favorit.');
    }
  }

  async function toggleDownloadBook(): Promise<void> {
    if (dlProgress) return;
    if (isDownloaded) {
      setIsDownloaded(false);
      await fetch('/api/maktabah/library', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookId, action: 'download', value: false }),
      });
      toast.info('Kitab dikeluarkan dari Rak Unduhan.');
      return;
    }

    // Smooth visual progressive caching (warms first batch of pages cleanly so reader feels instant).
    const pagesToWarm = Math.min(maxPage, 12);
    setDlProgress({ done: 0, total: pagesToWarm });
    try {
      for (let p = 1; p <= pagesToWarm; p += 1) {
        await fetch(
          `/api/maktabah/page?slug=${encodeURIComponent(bookSlug)}&p=${p}&v=${volumeNumber}&ed=${editionCode}`,
        ).catch(() => null);
        setDlProgress({ done: p, total: pagesToWarm });
      }
      const res = await fetch('/api/maktabah/library', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId,
          action: 'download',
          value: true,
          editionCode,
          volumeNumber,
          pageNumber: currentPageNumber,
        }),
      });
      if (res.ok) {
        setIsDownloaded(true);
        toast.success('Kitab siap di tab Diunduh & Favorit.');
      }
    } finally {
      window.setTimeout(() => setDlProgress(null), 500);
    }
  }

  async function toggleBookmark(): Promise<void> {
    if (activeBookmark) {
      const res = await fetch('/api/maktabah/bookmarks', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: activeBookmark.id }),
      });
      if (res.ok) {
        setBookmarks((prev) => prev.filter((b) => b.id !== activeBookmark.id));
        toast.info('Bookmark halaman dihapus.');
      }
      return;
    }

    const res = await fetch('/api/maktabah/bookmarks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bookId,
        editionCode,
        volumeNumber,
        pageNumber: currentPageNumber,
        label: `Hlm. ${currentPageNumber}`,
        excerptAr: '',
      }),
    });
    if (res.ok) {
      const json = (await res.json()) as { item?: UserBookmarkItem };
      if (json.item) {
        setBookmarks((prev) => [json.item!, ...prev]);
        toast.success(`Halaman ${currentPageNumber} ditandai bookmark.`);
      }
    }
  }

  async function saveHighlight(): Promise<void> {
    if (!selectedSnippet) return;
    setSavingAnn(true);
    try {
      const res = await fetch('/api/maktabah/annotations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId,
          editionCode,
          volumeNumber,
          pageNumber: currentPageNumber,
          selectedTextAr: selectedSnippet,
          highlightColor: selectedColor,
          noteText: noteDraft.trim(),
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { item?: UserAnnotationItem };
        if (json.item) {
          onAnnotationAdded(json.item);
          toast.success('Stabilo & catatan disimpan — teks langsung diwarnai.');
        }
        setSelectedSnippet('');
        setNoteDraft('');
        window.getSelection()?.removeAllRanges();
      } else {
        toast.error('Gagal menyimpan stabilo.');
      }
    } finally {
      setSavingAnn(false);
    }
  }

  async function removeAnnotation(id: string): Promise<void> {
    const res = await fetch('/api/maktabah/annotations', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      onAnnotationRemoved(id);
    }
  }

  return (
    <>
      {/* Compact topbar action buttons (shown ONLY when logged in) */}
      <button
        type="button"
        onClick={() => void toggleBookmark()}
        title={activeBookmark ? 'Hapus Bookmark' : 'Simpan Bookmark Halaman'}
        aria-label="Bookmark Halaman"
        className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border transition ${
          activeBookmark
            ? 'border-gold-400 bg-gold-500/20 text-gold-300'
            : 'border-white/20 bg-white/10 text-white hover:bg-white/20'
        }`}
      >
        <Bookmark className={`h-3.5 w-3.5 ${activeBookmark ? 'fill-current' : ''}`} />
      </button>

      <button
        type="button"
        onClick={() => void toggleFavorite()}
        title={isFavorite ? 'Hapus dari Favorit' : 'Tambahkan ke Favorit'}
        aria-label="Favorit Kitab"
        className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border transition ${
          isFavorite
            ? 'border-rose-400/70 bg-rose-500/20 text-rose-300'
            : 'border-white/20 bg-white/10 text-white hover:bg-white/20'
        }`}
      >
        <Heart className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
      </button>

      <button
        type="button"
        onClick={() => void toggleDownloadBook()}
        disabled={Boolean(dlProgress)}
        title={isDownloaded ? 'Tersimpan di Rak Unduhan' : 'Unduh ke Rak Pribadi'}
        aria-label="Unduh Kitab"
        className={`hidden h-8 shrink-0 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] font-semibold transition sm:inline-flex ${
          isDownloaded
            ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
            : 'border-white/20 bg-white/10 text-white hover:bg-white/20'
        }`}
      >
        {dlProgress ? (
          <>
            <Loader2 className="h-3 w-3 animate-spin" />
            <span>
              {dlProgress.done}/{dlProgress.total}
            </span>
          </>
        ) : isDownloaded ? (
          <>
            <Check className="h-3 w-3" />
            <span className="hidden lg:inline">Diunduh</span>
          </>
        ) : (
          <>
            <Download className="h-3 w-3" />
            <span className="hidden lg:inline">Unduh</span>
          </>
        )}
      </button>

      <button
        type="button"
        onClick={() => setDrawerOpen(true)}
        title="Bookmark & Stabilo Saya"
        aria-label="Catatan dan Bookmark Saya"
        className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-white/20 bg-white/10 px-2 text-[11px] font-semibold text-white transition hover:bg-white/20"
      >
        <Highlighter className="h-3.5 w-3.5 text-amber-300" />
        <span className="hidden xl:inline">
          Catatan ({bookmarks.length + annotations.length})
        </span>
      </button>

      {/* Animated Download Progress Banner */}
      <AnimatePresence>
        {dlProgress ? (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed top-14 left-1/2 z-50 w-[min(92vw,340px)] -translate-x-1/2 rounded-xl border border-gold-400/50 bg-[#1a221f]/95 px-3.5 py-2.5 text-xs text-white shadow-xl backdrop-blur"
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-gold-300" />
                Menyiapkan kitab untuk Rak Anda…
              </span>
              <span className="font-mono text-[11px] text-gold-300">
                {Math.round((dlProgress.done / dlProgress.total) * 100)}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <motion.div
                className="h-full rounded-full bg-gold-400"
                initial={{ width: 0 }}
                animate={{ width: `${(dlProgress.done / dlProgress.total) * 100}%` }}
                transition={{ duration: 0.25 }}
              />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Floating Stabilo + Ta'liq Selection Bar */}
      <AnimatePresence>
        {selectedSnippet ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed right-3 bottom-16 left-3 z-50 mx-auto max-w-md rounded-2xl border border-line-strong bg-surface p-3.5 text-fg shadow-2xl"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-brand">
                <Highlighter className="h-3.5 w-3.5" />
                Simpan Stabilo &amp; Ta&apos;liq
              </span>
              <button
                type="button"
                onClick={() => setSelectedSnippet('')}
                className="cursor-pointer rounded-md p-1 text-fg-muted hover:text-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p
              lang="ar"
              dir="rtl"
              className="font-arab mb-2.5 line-clamp-2 rounded-lg bg-surface-soft px-2.5 py-1.5 text-sm leading-relaxed"
            >
              {selectedSnippet}
            </p>
            <div className="mb-2.5 flex items-center gap-2">
              {(['yellow', 'green', 'blue', 'red'] as const).map((color) => (
                <button
                  key={color}
                  type="button"
                  title={COLOR_STYLES[color].label}
                  onClick={() => setSelectedColor(color)}
                  className={`h-6 w-6 cursor-pointer rounded-full border-2 transition ${COLOR_STYLES[color].swatch} ${
                    selectedColor === color
                      ? 'scale-110 border-fg ring-2 ring-brand/30'
                      : 'border-transparent opacity-80'
                  }`}
                />
              ))}
              <input
                type="text"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Catatan singkat (opsional)…"
                className="h-8 min-w-0 flex-1 rounded-lg border border-line bg-surface-soft px-2.5 text-xs text-fg outline-none focus:border-brand"
              />
            </div>
            <button
              type="button"
              disabled={savingAnn}
              onClick={() => void saveHighlight()}
              className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-brand text-xs font-semibold text-brand-fg hover:bg-brand-hover disabled:opacity-60"
            >
              {savingAnn ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              Simpan Stabilo ke Hlm. {currentPageNumber}
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Personal Bookmarks & Highlights Drawer */}
      <AnimatePresence>
        {drawerOpen ? (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]">
            <div className="flex-1" onClick={() => setDrawerOpen(false)} />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.22 }}
              className="flex h-full w-full max-w-sm flex-col border-l border-line bg-surface text-fg shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <h2 className="font-serif text-base font-semibold">Catatan Kitab Saya</h2>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="cursor-pointer rounded-lg p-1 text-fg-muted hover:bg-surface-soft hover:text-fg"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1 border-b border-line p-2 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setDrawerTab('bookmarks')}
                  className={`cursor-pointer rounded-lg py-1.5 transition ${
                    drawerTab === 'bookmarks'
                      ? 'bg-brand text-brand-fg'
                      : 'text-fg-muted hover:bg-surface-soft'
                  }`}
                >
                  Bookmark ({bookmarks.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab('highlights')}
                  className={`cursor-pointer rounded-lg py-1.5 transition ${
                    drawerTab === 'highlights'
                      ? 'bg-brand text-brand-fg'
                      : 'text-fg-muted hover:bg-surface-soft'
                  }`}
                >
                  Stabilo ({annotations.length})
                </button>
              </div>

              <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5 text-xs">
                {drawerTab === 'bookmarks' ? (
                  bookmarks.length === 0 ? (
                    <p className="py-10 text-center text-fg-muted">
                      Belum ada bookmark di kitab ini.
                    </p>
                  ) : (
                    bookmarks.map((bm) => (
                      <div
                        key={bm.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-soft p-3"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onJumpPage(bm.pageNumber);
                            setDrawerOpen(false);
                          }}
                          className="min-w-0 flex-1 cursor-pointer text-left"
                        >
                          <p className="font-bold text-fg">
                            Halaman {bm.pageNumber}{' '}
                            <span className="font-normal text-fg-muted">· Jilid {bm.volumeNumber}</span>
                          </p>
                          <p className="text-[11px] text-fg-muted uppercase">{bm.editionCode}</p>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await fetch('/api/maktabah/bookmarks', {
                              method: 'DELETE',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ id: bm.id }),
                            });
                            if (r.ok) {
                              setBookmarks((prev) => prev.filter((x) => x.id !== bm.id));
                            }
                          }}
                          className="cursor-pointer rounded p-1 text-fg-muted hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))
                  )
                ) : annotations.length === 0 ? (
                  <p className="py-10 text-center text-fg-muted">
                    Blok teks Arab pada halaman kitab untuk memberi stabilo &amp; ta&apos;liq.
                  </p>
                ) : (
                  annotations.map((ann) => (
                    <div
                      key={ann.id}
                      className={`rounded-xl border p-3 ${COLOR_STYLES[ann.highlightColor].bg}`}
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onJumpPage(ann.pageNumber);
                            setDrawerOpen(false);
                          }}
                          className="cursor-pointer text-[11px] font-bold text-fg underline-offset-2 hover:underline"
                        >
                          Hlm. {ann.pageNumber} · {ann.editionCode.toUpperCase()}
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeAnnotation(ann.id)}
                          className="cursor-pointer text-fg-muted hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p lang="ar" dir="rtl" className="font-arab text-sm leading-relaxed text-fg">
                        {ann.selectedTextAr}
                      </p>
                      {ann.noteText ? (
                        <p className="mt-1.5 border-t border-black/10 pt-1.5 text-[11px] text-fg-secondary dark:border-white/10">
                          {ann.noteText}
                        </p>
                      ) : null}
                    </div>
                  ))
                )}
              </div>
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
