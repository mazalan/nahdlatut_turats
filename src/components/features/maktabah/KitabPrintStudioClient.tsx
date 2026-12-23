'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowLeft, BookOpen, CheckCircle2, FileDown, Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { normalizeArabicSearch, stripArabicDiacritics } from '@/lib/arabic';
import { getEditionLabel, type EditionCode } from '@/lib/maktabah/editions';
import { parseBookInfoAr } from '@/lib/maktabah/info-parser';
import { toArabicIndicNumber } from '@/lib/maktabah/parser';
import type {
  BookPrintShellPayload,
  ReaderPageData,
  ReaderTocItem,
} from '@/lib/maktabah/reader-service';

interface KitabPrintStudioClientProps {
  shell: BookPrintShellPayload;
  editionCode: EditionCode;
  volumeNumber: number;
}

const PART_SIZE = 120;
const FETCH_BATCH_SIZE = 3;

export function KitabPrintStudioClient({
  shell,
  editionCode,
  volumeNumber,
}: KitabPrintStudioClientProps) {
  const { book, toc } = shell;
  const maxAvailable = Math.max(1, book.totalPages);
  const parts = useMemo(() => {
    const out: { index: number; from: number; to: number }[] = [];
    for (let start = 1, idx = 1; start <= maxAvailable; start += PART_SIZE, idx += 1) {
      out.push({ index: idx, from: start, to: Math.min(maxAvailable, start + PART_SIZE - 1) });
    }
    return out;
  }, [maxAvailable]);

  const [fromPage, setFromPage] = useState(1);
  const [toPage, setToPage] = useState(Math.min(maxAvailable, PART_SIZE));
  const [includeHarakat, setIncludeHarakat] = useState(true);
  const [showSourceMarkers, setShowSourceMarkers] = useState(false);

  const [pageMap, setPageMap] = useState<Map<number, ReaderPageData>>(() => new Map());
  const pageMapRef = useRef<Map<number, ReaderPageData>>(pageMap);
  const [knownCached, setKnownCached] = useState<Set<number>>(
    () => new Set(shell.cachedPageNumbers),
  );

  const [loadState, setLoadState] = useState<{
    active: boolean;
    pct: number;
    loaded: number;
    total: number;
    status: string;
    failedCount: number;
  }>({
    active: true,
    pct: 0,
    loaded: 0,
    total: Math.min(maxAvailable, PART_SIZE),
    status: 'Menghubungkan ke arsip kitab…',
    failedCount: 0,
  });

  const [reloadTick, setReloadTick] = useState(0);
  const [pdfProgress, setPdfProgress] = useState<{ pct: number; status: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [doneFile, setDoneFile] = useState<string | null>(null);
  const [hydrationInfo, setHydrationInfo] = useState<{
    cachedPages: number;
    totalPages: number;
    status: string;
  } | null>(null);

  const editionLabel = getEditionLabel(editionCode);

  const safeRange = useMemo(() => {
    const start = Math.max(1, Math.min(fromPage, maxAvailable));
    const end = Math.max(start, Math.min(toPage, start + PART_SIZE - 1, maxAvailable));
    return { start, end, total: end - start + 1 };
  }, [fromPage, toPage, maxAvailable]);

  // Progressive 0% → 100% loader whenever the selected range changes:
  // 1) One fast DB batch call (`GET /api/maktabah/pages-batch`) loads all already-cached pages instantaneously.
  // 2) Any missing pages are fetched politely in batches of 3 (`GET /api/maktabah/page`) while updating progress live.
  useEffect(() => {
    let cancelled = false;
    const { start, end, total } = safeRange;

    const run = async (): Promise<void> => {
      setLoadState({
        active: true,
        pct: 4,
        loaded: 0,
        total,
        status: `Memuat halaman ${start}–${end} dari server…`,
        failedCount: 0,
      });

      const localCopy = new Map(pageMapRef.current);

      // Step 1: fast single SQL batch for cached pages
      try {
        const batchQs = new URLSearchParams({
          slug: book.slug,
          v: String(volumeNumber),
          ed: editionCode,
          from: String(start),
          to: String(end),
        });
        const res = await fetch(`/api/maktabah/pages-batch?${batchQs.toString()}`);
        if (!cancelled && res.ok) {
          const json = (await res.json()) as { pages?: ReaderPageData[] };
          if (Array.isArray(json.pages)) {
            for (const p of json.pages) localCopy.set(p.pageNumber, p);
          }
        }
      } catch {
        // Proceed to individual fetches below if batch query hiccups.
      }

      if (cancelled) return;
      pageMapRef.current = localCopy;
      setPageMap(new Map(localCopy));
      setKnownCached((prev) => {
        const next = new Set(prev);
        for (const k of localCopy.keys()) next.add(k);
        return next;
      });

      const missing: number[] = [];
      for (let p = start; p <= end; p += 1) {
        if (!localCopy.has(p)) missing.push(p);
      }

      let doneInRange = total - missing.length;
      if (missing.length === 0) {
        setLoadState({
          active: false,
          pct: 100,
          loaded: doneInRange,
          total,
          status: `Seluruh ${total} halaman siap dicetak.`,
          failedCount: 0,
        });
        return;
      }

      setLoadState({
        active: true,
        pct: Math.max(8, Math.round((doneInRange / total) * 100)),
        loaded: doneInRange,
        total,
        status: `Mengunduh sisa ${missing.length} halaman (${doneInRange}/${total})…`,
        failedCount: 0,
      });

      // Step 2: politely hydrate missing pages in batches of 3 with real-time 0→100% progress
      let failed = 0;
      for (let i = 0; i < missing.length; i += FETCH_BATCH_SIZE) {
        if (cancelled) return;
        const batch = missing.slice(i, i + FETCH_BATCH_SIZE);
        const results = await Promise.all(
          batch.map(async (num): Promise<ReaderPageData | null> => {
            try {
              const qs = new URLSearchParams({
                slug: book.slug,
                p: String(num),
                v: String(volumeNumber),
                ed: editionCode,
              });
              const r = await fetch(`/api/maktabah/page?${qs.toString()}`);
              if (!r.ok) return null;
              const j = (await r.json()) as { page?: ReaderPageData };
              return j.page ?? null;
            } catch {
              return null;
            }
          }),
        );

        if (cancelled) return;
        let newlyGot = 0;
        for (const item of results) {
          if (item) {
            localCopy.set(item.pageNumber, item);
            newlyGot += 1;
          } else {
            failed += 1;
          }
        }
        doneInRange += newlyGot;
        const processed = total - missing.length + Math.min(missing.length, i + batch.length);
        const pct = Math.min(99, Math.max(8, Math.round((processed / total) * 100)));

        pageMapRef.current = new Map(localCopy);
        setPageMap(new Map(localCopy));
        setKnownCached((prev) => {
          const next = new Set(prev);
          for (const item of results) {
            if (item) next.add(item.pageNumber);
          }
          return next;
        });
        setLoadState({
          active: true,
          pct,
          loaded: doneInRange,
          total,
          status: `Menyiapkan halaman kitab (${processed}/${total})…`,
          failedCount: failed,
        });
      }

      if (!cancelled) {
        setLoadState({
          active: false,
          pct: 100,
          loaded: doneInRange,
          total,
          status:
            failed > 0
              ? `${doneInRange}/${total} halaman tersedia (${failed} belum merespons).`
              : `Seluruh ${total} halaman lengkap & siap dicetak.`,
          failedCount: failed,
        });
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [book.slug, editionCode, volumeNumber, safeRange, reloadTick]);

  const missingInRangeCount = useMemo(() => {
    let missing = 0;
    for (let p = safeRange.start; p <= safeRange.end; p += 1) {
      if (!knownCached.has(p) && !pageMap.has(p)) missing += 1;
    }
    return missing;
  }, [knownCached, pageMap, safeRange]);

  async function triggerBackgroundComplete() {
    const res = await fetch(
      `/api/maktabah/hydrate-status?slug=${encodeURIComponent(book.slug)}&v=${volumeNumber}&ed=${editionCode}&trigger=1`,
    ).catch(() => null);
    if (res?.ok) {
      const json = (await res.json()) as {
        cachedPages: number;
        totalPages: number;
        status: string;
      };
      setHydrationInfo(json);
      toast.info('Pengunduhan kelengkapan seluruh kitab berjalan di latar belakang.');
    }
  }

  const uniqueToc = useMemo(() => {
    const seen = new Set<string>();
    const out: ReaderTocItem[] = [];
    for (const item of toc) {
      const k = `${normalizeArabicSearch(item.titleAr)}:${item.pageNumber}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(item);
      if (out.length >= 120) break;
    }
    return out;
  }, [toc]);

  const parsedInfo = useMemo(() => parseBookInfoAr(book.bookInfoAr), [book.bookInfoAr]);

  const selectedPages = useMemo(() => {
    const out: ReaderPageData[] = [];
    for (let p = safeRange.start; p <= safeRange.end; p += 1) {
      const found = pageMap.get(p);
      if (found) out.push(found);
    }
    return out;
  }, [pageMap, safeRange]);

  async function downloadA4Pdf() {
    if (busy || loadState.active) return;
    setBusy(true);
    setDoneFile(null);
    setPdfProgress({ pct: 12, status: 'Menyusun layout A4 & merender teks Arab vektor…' });

    try {
      setPdfProgress({ pct: 48, status: 'Mengonversi teks Arab & Fihris ke PDF vektor…' });
      const pdfRes = await fetch('/api/maktabah/export-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: book.slug,
          volumeNumber,
          editionCode,
          fromPage: safeRange.start,
          toPage: safeRange.end,
          includeHarakat,
          showSourceMarkers,
        }),
      });

      if (!pdfRes.ok) {
        const errJson = (await pdfRes.json().catch(() => ({}))) as { error?: string };
        toast.error(errJson.error ?? 'Gagal membuat file PDF A4.');
        setPdfProgress(null);
        return;
      }

      setPdfProgress({ pct: 90, status: 'Mengunduh file PDF…' });
      const blob = await pdfRes.blob();
      const filename = `${book.slug}-a4-j${volumeNumber}-p${safeRange.start}-${safeRange.end}.pdf`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);

      setPdfProgress({ pct: 100, status: 'Selesai! File PDF A4 berhasil diunduh.' });
      setDoneFile(filename);
      toast.success(`PDF A4 (${(blob.size / 1024).toFixed(0)} KB) berhasil diunduh.`);
    } catch {
      toast.error('Terjadi kesalahan saat mengekspor PDF A4.');
      setPdfProgress(null);
    } finally {
      setBusy(false);
    }
  }

  const activeBar = pdfProgress ?? (loadState.active ? { pct: loadState.pct, status: loadState.status } : null);

  return (
    <div className="min-h-screen bg-[#eeeae1] text-[#1f1a14]">
      {/* Sticky Control Header — renders immediately, never blocks the browser! */}
      <header className="sticky top-0 z-40 border-b border-black/15 bg-[#0d3328] px-4 py-3 text-white shadow-md">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href={`/kitab/${book.slug}?v=${volumeNumber}&ed=${editionCode}`}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/20 hover:bg-white/10"
              aria-label="Kembali ke pembaca kitab"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold tracking-wider text-gold-300 uppercase">
                Ekspor PDF A4 Vektor · {editionLabel} · Teks Arab Bisa Disalin
              </p>
              <p lang="ar" dir="rtl" className="font-arab truncate text-sm font-bold">
                {book.titleAr}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2 py-1">
              <span className="opacity-80">Rujukan:</span>
              <input
                type="number"
                min={1}
                max={maxAvailable}
                value={fromPage}
                onChange={(e) => setFromPage(Math.max(1, Number(e.target.value) || 1))}
                className="w-12 rounded bg-white/15 px-1 text-center font-mono outline-none"
              />
              <span>–</span>
              <input
                type="number"
                min={fromPage}
                max={maxAvailable}
                value={toPage}
                onChange={(e) =>
                  setToPage(
                    Math.max(fromPage, Math.min(maxAvailable, Number(e.target.value) || fromPage)),
                  )
                }
                className="w-12 rounded bg-white/15 px-1 text-center font-mono outline-none"
              />
            </label>

            <button
              type="button"
              onClick={() => setIncludeHarakat((v) => !v)}
              className={`cursor-pointer rounded-lg border px-2.5 py-1.5 font-semibold transition ${
                includeHarakat
                  ? 'border-gold-400 bg-gold-500/20 text-gold-200'
                  : 'border-white/15 text-white/75'
              }`}
            >
              {includeHarakat ? 'Berharakat' : 'Gundul'}
            </button>

            <button
              type="button"
              onClick={() => setShowSourceMarkers((v) => !v)}
              title="Tampilkan penanda kecil nomor halaman cetak asli di teks"
              className={`cursor-pointer rounded-lg border px-2.5 py-1.5 font-semibold transition ${
                showSourceMarkers
                  ? 'border-gold-400 bg-gold-500/20 text-gold-200'
                  : 'border-white/15 text-white/75'
              }`}
            >
              {showSourceMarkers ? 'Penanda Hal: ON' : 'Penanda Hal: OFF'}
            </button>

            <button
              type="button"
              disabled={busy || loadState.active}
              onClick={() => void downloadA4Pdf()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-gold-500 px-4 py-1.5 font-bold text-emerald-950 shadow-sm transition hover:bg-gold-400 disabled:opacity-60"
            >
              {busy || loadState.active ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileDown className="h-3.5 w-3.5" />
              )}
              {busy
                ? 'Membuat PDF…'
                : loadState.active
                  ? `Memuat ${loadState.pct}%`
                  : 'Unduh File PDF (A4)'}
            </button>
          </div>
        </div>

        {/* Part Selector Chips */}
        <div className="mx-auto mt-2.5 flex max-w-5xl flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            {parts.length > 1 ? (
              parts.slice(0, 10).map((pt) => {
                const active = safeRange.start === pt.from && safeRange.end === pt.to;
                return (
                  <button
                    key={pt.index}
                    type="button"
                    onClick={() => {
                      setFromPage(pt.from);
                      setToPage(pt.to);
                    }}
                    className={`cursor-pointer rounded-full border px-2.5 py-0.5 font-semibold transition ${
                      active
                        ? 'border-gold-400 bg-gold-500 text-emerald-950'
                        : 'border-white/15 bg-white/5 text-white/85 hover:bg-white/15'
                    }`}
                  >
                    Bag. {pt.index} ({pt.from}–{pt.to})
                  </button>
                );
              })
            ) : (
              <span className="text-white/80">
                Seluruh isi kitab: hlm. 1–{maxAvailable}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {missingInRangeCount > 0 ? (
              <button
                type="button"
                onClick={() => void triggerBackgroundComplete()}
                className="cursor-pointer rounded-full border border-amber-300/60 bg-amber-500/20 px-2.5 py-0.5 font-semibold text-amber-200 hover:bg-amber-500/30"
              >
                {missingInRangeCount} hlm belum di-cache · Lengkapi Latar Belakang
              </button>
            ) : (
              <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-semibold text-emerald-200">
                Rentang lengkap di server
              </span>
            )}
            {hydrationInfo ? (
              <span className="font-mono text-gold-300">
                {hydrationInfo.cachedPages}/{hydrationInfo.totalPages} hlm
              </span>
            ) : null}
          </div>
        </div>

        {/* Realtime Progress Bar 0% → 100% */}
        {activeBar ? (
          <div className="mx-auto mt-2.5 max-w-5xl">
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1.5">
                {activeBar.pct >= 100 ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                ) : (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-gold-300" />
                )}
                {activeBar.status}
                {doneFile && pdfProgress?.pct === 100 ? (
                  <code className="rounded bg-white/10 px-1.5">{doneFile}</code>
                ) : null}
              </span>
              <span className="font-mono font-bold text-gold-300">{activeBar.pct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <motion.div
                className="h-full rounded-full bg-gold-400"
                initial={{ width: 0 }}
                animate={{ width: `${activeBar.pct}%` }}
                transition={{ duration: 0.28 }}
              />
            </div>
          </div>
        ) : null}
      </header>

      {/* Live A4 Continuous-Reflow Preview (210mm width) */}
      <main className="mx-auto max-w-[210mm] space-y-6 px-3 py-6 sm:px-0">
        {/* 1. A4 Cover Preview */}
        <section
          dir="rtl"
          className="flex min-h-[260mm] flex-col items-center justify-between border-4 border-double border-[#0f3d2f] bg-[#fffefb] p-12 text-center shadow-lg"
        >
          <p lang="ar" className="font-arab text-xl text-[#8c6b29]">
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </p>
          <div>
            <p className="mb-3 text-xs font-semibold tracking-[0.22em] text-[#6d5c40] uppercase">
              {book.categoryNameId}
            </p>
            <h1 lang="ar" className="font-arab text-4xl font-bold leading-[1.6] text-[#0c3125] sm:text-5xl">
              {book.titleAr}
            </h1>
            <div className="mx-auto my-6 w-36 border-t-2 border-[#b99344]" />
            <p lang="ar" className="font-arab text-2xl font-semibold text-[#3f3526]">
              تأليف: {book.authorNameAr}
            </p>
          </div>
          <div className="text-xs text-[#6d5c40]">
            <p className="font-display text-sm font-bold tracking-widest text-[#0f3d2f]">
              NAHDLATUT TURATS
            </p>
            <p className="mt-1">
              Format A4 Continuous Reflow · {editionLabel} · Jilid {volumeNumber}
            </p>
          </div>
        </section>

        {/* 2. Identity Sheet Preview */}
        {parsedInfo.length > 0 ? (
          <section dir="rtl" className="border border-[#d6c9ae] bg-white p-10 shadow-md">
            <h2 className="font-arab mb-5 border-y border-[#b99344] py-2 text-center text-2xl font-bold text-[#0c3125]">
              بِطَاقَةُ الْكِتَابِ
            </h2>
            <dl className="space-y-3 text-right">
              {parsedInfo.map((row, idx) => (
                <div key={`${row.key}-${idx}`} className="rounded border border-[#e3dac7] px-4 py-2.5">
                  <dt className="font-arab text-sm font-bold text-[#0f3d2f]">{row.labelAr}</dt>
                  <dd className="font-arab mt-0.5 text-[15px] leading-[1.8]">{row.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}

        {/* 3. Precision Deduplicated Fihris Preview */}
        {uniqueToc.length > 0 ? (
          <section dir="rtl" className="border border-[#d6c9ae] bg-white p-10 shadow-md">
            <h2 className="font-arab mb-5 border-y border-[#b99344] py-2 text-center text-2xl font-bold text-[#0c3125]">
              فِهْرِسُ الْمَوْضُوعَاتِ
            </h2>
            <ul className="space-y-1.5">
              {uniqueToc.map((item) => (
                <li
                  key={item.id}
                  className="flex items-baseline gap-2"
                  style={{ paddingRight: `${Math.max(0, item.level - 1) * 18}px` }}
                >
                  <span lang="ar" className="font-arab text-[15px]">
                    {item.titleAr}
                  </span>
                  <span className="flex-1 border-b border-dotted border-[#bba985]" />
                  <span className="font-arab shrink-0 text-sm text-[#6d5c40]">
                    ص {toArabicIndicNumber(item.pageNumber)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* 4. Continuous Reflow Body Preview with Premium Spinner + 0% → 100% Progress Card */}
        <article
          dir="rtl"
          lang="ar"
          className="border border-[#d6c9ae] bg-white px-6 py-8 shadow-md sm:px-10 sm:py-10"
        >
          {loadState.active ? (
            <div
              dir="ltr"
              className="mb-8 rounded-2xl border border-[#d9ccb2] bg-[#fbf8f1] p-6 text-center shadow-xs"
            >
              <div className="relative mx-auto mb-4 flex h-16 w-16 items-center justify-center">
                <span className="absolute inset-0 rounded-full border-2 border-[#e3d7be]" />
                <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-[#0f3d2f] border-r-[#b99344]" />
                <BookOpen className="h-6 w-6 text-[#0f3d2f]" />
              </div>
              <p className="text-sm font-semibold text-[#0c3125]">{loadState.status}</p>
              <p className="mt-1 text-xs text-[#6d5c40]">
                {loadState.loaded} dari {loadState.total} halaman siap ·{' '}
                <strong className="font-mono text-[#0f3d2f]">{loadState.pct}%</strong>
              </p>
              <div className="mx-auto mt-3 h-2 max-w-sm overflow-hidden rounded-full bg-[#e6dcc6]">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-[#0f3d2f] to-[#b99344]"
                  initial={{ width: 0 }}
                  animate={{ width: `${loadState.pct}%` }}
                  transition={{ duration: 0.25 }}
                />
              </div>
            </div>
          ) : loadState.failedCount > 0 ? (
            <div
              dir="ltr"
              className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900"
            >
              <span>{loadState.status}</span>
              <button
                type="button"
                onClick={() => setReloadTick((t) => t + 1)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-amber-900 px-3 py-1 font-semibold text-white hover:bg-amber-800"
              >
                <RefreshCw className="h-3 w-3" />
                Coba Lengkapi Lagi
              </button>
            </div>
          ) : (
            <p className="font-arab mb-5 border-b border-[#e5dbc6] pb-2 text-center text-xs text-[#6d5c40]">
              Pratinjau aliran teks A4 ({selectedPages.length} halaman lengkap) — klik{' '}
              <strong dir="ltr">Unduh File PDF (A4)</strong> di atas untuk file PDF vektor final.
            </p>
          )}

          <div className="font-arab space-y-3 text-justify text-[18px] leading-[2.05]">
            {selectedPages.map((pg) => {
              const matan = pg.matanAr
                ? includeHarakat
                  ? pg.matanAr
                  : stripArabicDiacritics(pg.matanAr)
                : null;
              const body = includeHarakat ? pg.syarahAr : stripArabicDiacritics(pg.syarahAr);
              const footnotes = pg.footnotesAr
                ? includeHarakat
                  ? pg.footnotesAr
                  : stripArabicDiacritics(pg.footnotesAr)
                : null;

              return (
                <div key={pg.id} className="space-y-2">
                  {matan ? (
                    <div className="border-r-2 border-[#b99344] bg-[#faf6eb] px-4 py-2 font-semibold text-[#0d2b21]">
                      {showSourceMarkers ? (
                        <span className="ml-2 rounded border border-[#d8c8a6] bg-white px-1.5 text-[11px] text-[#7c6842]">
                          ص {toArabicIndicNumber(pg.pageNumber)}
                        </span>
                      ) : null}
                      {matan}
                    </div>
                  ) : null}
                  <p style={{ textIndent: '1.2em' }}>
                    {!matan && showSourceMarkers ? (
                      <span className="ml-2 rounded border border-[#d8c8a6] bg-[#fcf8ee] px-1.5 text-[11px] text-[#7c6842]">
                        ص {toArabicIndicNumber(pg.pageNumber)}
                      </span>
                    ) : null}
                    {body}
                  </p>
                  {footnotes ? (
                    <aside className="border-t border-[#d9ceb5] bg-[#fcfbf8] px-3 py-1.5 text-[13px] leading-[1.7] text-[#4f4434]">
                      <strong className="ml-1 text-[#0f3d2f]">
                        حاشية ({toArabicIndicNumber(pg.pageNumber)}):
                      </strong>
                      {footnotes}
                    </aside>
                  ) : null}
                </div>
              );
            })}
          </div>
        </article>
      </main>
    </div>
  );
}
