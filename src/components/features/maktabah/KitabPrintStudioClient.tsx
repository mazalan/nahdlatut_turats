'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowLeft, CheckCircle2, FileDown, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { normalizeArabicSearch, stripArabicDiacritics } from '@/lib/arabic';
import { getEditionLabel, type EditionCode } from '@/lib/maktabah/editions';
import { parseBookInfoAr } from '@/lib/maktabah/info-parser';
import { toArabicIndicNumber } from '@/lib/maktabah/parser';
import type { BookReaderPayload, ReaderPageData, ReaderTocItem } from '@/lib/maktabah/reader-service';

interface KitabPrintStudioClientProps {
  payload: BookReaderPayload;
  editionCode: EditionCode;
  volumeNumber: number;
}

export function KitabPrintStudioClient({
  payload,
  editionCode,
  volumeNumber,
}: KitabPrintStudioClientProps) {
  const { book, toc } = payload;
  const maxAvailable = Math.max(1, book.totalPages);
  const partSize = 120;
  const parts = useMemo(() => {
    const out: { index: number; from: number; to: number }[] = [];
    for (let start = 1, idx = 1; start <= maxAvailable; start += partSize, idx += 1) {
      out.push({ index: idx, from: start, to: Math.min(maxAvailable, start + partSize - 1) });
    }
    return out;
  }, [maxAvailable]);

  const [fromPage, setFromPage] = useState(1);
  const [toPage, setToPage] = useState(Math.min(maxAvailable, partSize));
  const [includeHarakat, setIncludeHarakat] = useState(true);
  const [showSourceMarkers, setShowSourceMarkers] = useState(false);
  const [pages, setPages] = useState<ReaderPageData[]>(() =>
    [...payload.allPages].sort((a, b) => a.pageNumber - b.pageNumber),
  );
  const [progress, setProgress] = useState<{ pct: number; status: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [doneFile, setDoneFile] = useState<string | null>(null);
  const [hydrationInfo, setHydrationInfo] = useState<{
    cachedPages: number;
    totalPages: number;
    status: string;
  } | null>(null);

  const missingInRangeCount = useMemo(() => {
    const have = new Set(pages.map((p) => p.pageNumber));
    let missing = 0;
    for (let p = fromPage; p <= toPage; p += 1) {
      if (!have.has(p)) missing += 1;
    }
    return missing;
  }, [pages, fromPage, toPage]);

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
      toast.info('Pengunduhan kelengkapan kitab berjalan otomatis di latar belakang.');
    }
  }

  const editionLabel = getEditionLabel(editionCode);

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

  const selectedPages = useMemo(
    () =>
      pages
        .filter((p) => p.pageNumber >= fromPage && p.pageNumber <= toPage)
        .sort((a, b) => a.pageNumber - b.pageNumber),
    [pages, fromPage, toPage],
  );

  async function downloadA4Pdf() {
    if (busy) return;
    const safeStart = Math.max(1, Math.min(fromPage, maxAvailable));
    const safeEnd = Math.max(safeStart, Math.min(toPage, safeStart + 119, maxAvailable));
    const total = safeEnd - safeStart + 1;

    setBusy(true);
    setDoneFile(null);
    setProgress({ pct: 5, status: 'Menyiapkan halaman kitab dari server…' });

    try {
      const existingMap = new Map<number, ReaderPageData>();
      for (const p of pages) existingMap.set(p.pageNumber, p);

      // Phase 1 (5% → 65%): ensure every requested page is hydrated into PostgreSQL cache.
      let fetched = 0;
      for (let num = safeStart; num <= safeEnd; num += 1) {
        if (!existingMap.has(num)) {
          const qs = new URLSearchParams({
            slug: book.slug,
            p: String(num),
            v: String(volumeNumber),
            ed: editionCode,
          });
          const res = await fetch(`/api/maktabah/page?${qs.toString()}`).catch(() => null);
          if (res?.ok) {
            const json = (await res.json()) as { page?: ReaderPageData };
            if (json.page) existingMap.set(json.page.pageNumber, json.page);
          }
        }
        fetched += 1;
        setProgress({
          pct: 5 + Math.round((fetched / total) * 60),
          status: `Mengumpulkan isi kitab (${fetched}/${total})…`,
        });
      }

      setPages(Array.from(existingMap.values()).sort((a, b) => a.pageNumber - b.pageNumber));
      setFromPage(safeStart);
      setToPage(safeEnd);

      // Phase 2 (65% → 92%): Server-side Chromium HarfBuzz A4 vector PDF export.
      setProgress({
        pct: 75,
        status: 'Menyusun layout A4 & merender teks Arab vektor…',
      });

      const pdfRes = await fetch('/api/maktabah/export-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: book.slug,
          volumeNumber,
          editionCode,
          fromPage: safeStart,
          toPage: safeEnd,
          includeHarakat,
          showSourceMarkers,
        }),
      });

      if (!pdfRes.ok) {
        const errJson = (await pdfRes.json().catch(() => ({}))) as { error?: string };
        toast.error(errJson.error ?? 'Gagal membuat file PDF A4.');
        setProgress(null);
        return;
      }

      setProgress({ pct: 95, status: 'Mengunduh file PDF…' });
      const blob = await pdfRes.blob();
      const filename = `${book.slug}-a4-j${volumeNumber}-p${safeStart}-${safeEnd}.pdf`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);

      setProgress({ pct: 100, status: 'Selesai! File PDF A4 berhasil diunduh.' });
      setDoneFile(filename);
      toast.success(`PDF A4 (${(blob.size / 1024).toFixed(0)} KB) berhasil diunduh.`);
    } catch {
      toast.error('Terjadi kesalahan saat mengekspor PDF A4.');
      setProgress(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#eeeae1] text-[#1f1a14]">
      {/* Sticky Control Header */}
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
              disabled={busy}
              onClick={() => void downloadA4Pdf()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-gold-500 px-4 py-1.5 font-bold text-emerald-950 shadow-sm transition hover:bg-gold-400 disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileDown className="h-3.5 w-3.5" />
              )}
              {busy ? 'Membuat PDF…' : 'Unduh File PDF (A4)'}
            </button>
          </div>
        </div>

        {/* Part Selector Chips (e.g. Bagian 1: 1–120, Bagian 2: 121–240, ...) */}
        <div className="mx-auto mt-2.5 flex max-w-5xl flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            {parts.length > 1 ? (
              parts.slice(0, 10).map((pt) => {
                const active = fromPage === pt.from && toPage === pt.to;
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
        {progress ? (
          <div className="mx-auto mt-2.5 max-w-5xl">
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1.5">
                {progress.pct >= 100 ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                ) : (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-gold-300" />
                )}
                {progress.status}
                {doneFile ? <code className="rounded bg-white/10 px-1.5">{doneFile}</code> : null}
              </span>
              <span className="font-mono font-bold text-gold-300">{progress.pct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <motion.div
                className="h-full rounded-full bg-gold-400"
                initial={{ width: 0 }}
                animate={{ width: `${progress.pct}%` }}
                transition={{ duration: 0.3 }}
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

        {/* 4. Continuous Reflow Body Preview (flows seamlessly onto A4 pages!) */}
        <article
          dir="rtl"
          lang="ar"
          className="border border-[#d6c9ae] bg-white px-10 py-10 shadow-md"
        >
          <p className="font-arab mb-5 border-b border-[#e5dbc6] pb-2 text-center text-xs text-[#6d5c40]">
            Pratinjau aliran teks A4 — teks mengalir penuh tanpa potongan halaman sumber. Klik{' '}
            <strong dir="ltr">Unduh File PDF (A4)</strong> di atas untuk file PDF vektor final.
          </p>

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
