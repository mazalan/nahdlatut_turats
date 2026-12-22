'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { ArrowLeft, Eye, EyeOff, Loader2, ShieldAlert, ShieldCheck, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import {
  runWatchlistScanAction,
  saveCurationSettingsAction,
  updateBookCurationAction,
  updateMaktabahCategoryAction,
} from '@/app/admin/maktabah/kurasi/actions';
import { Button } from '@/components/ui/Button';
import type { CurationVisibilityMode, CurationWorkspacePayload } from '@/lib/dal/maktabah-curation';

export function AdminMaktabahCurationClient({
  initialData,
}: {
  initialData: CurationWorkspacePayload;
}) {
  const [data, setData] = useState(initialData);
  const [tab, setTab] = useState<'manhaj' | 'categories'>('manhaj');
  const [mode, setMode] = useState<CurationVisibilityMode>(initialData.settings.visibilityMode);
  const [keywordsText, setKeywordsText] = useState(
    initialData.settings.watchlistKeywords.join('\n'),
  );
  const [pending, startTransition] = useTransition();

  function saveSettings() {
    const keywords = keywordsText
      .split(/\n|,/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);
    startTransition(async () => {
      const res = await saveCurationSettingsAction({
        visibilityMode: mode,
        watchlistKeywords: keywords,
      });
      if (res.ok) toast.success(res.message);
      else toast.error(res.message);
    });
  }

  function scanNow() {
    startTransition(async () => {
      const res = await runWatchlistScanAction();
      if (res.ok) {
        toast.success(res.message);
        window.location.reload();
      } else {
        toast.error(res.message);
      }
    });
  }

  function setBookTag(
    bookId: string,
    tag: 'ahlussunnah' | 'disembunyikan' | 'perlu_tinjauan' | 'netral_ilmu',
  ) {
    startTransition(async () => {
      const res = await updateBookCurationAction({ bookId, tag });
      if (res.ok) {
        toast.success(res.message);
        setData((prev) => ({
          ...prev,
          flaggedBooks:
            tag === 'ahlussunnah' || tag === 'netral_ilmu'
              ? prev.flaggedBooks.filter((b) => b.id !== bookId)
              : prev.flaggedBooks.map((b) =>
                  b.id === bookId ? { ...b, curationTag: tag, isPublished: tag !== 'disembunyikan' } : b,
                ),
        }));
      } else {
        toast.error(res.message);
      }
    });
  }

  function toggleCategory(catId: string, nextVisible: boolean) {
    startTransition(async () => {
      const res = await updateMaktabahCategoryAction({ categoryId: catId, isVisible: nextVisible });
      if (res.ok) {
        toast.success(nextVisible ? 'Kategori ditampilkan di /kitab.' : 'Kategori disembunyikan dari /kitab.');
        setData((prev) => ({
          ...prev,
          categories: prev.categories.map((c) =>
            c.id === catId ? { ...c, isVisible: nextVisible } : c,
          ),
        }));
      } else {
        toast.error(res.message);
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/admin/maktabah"
            className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Maktabah Admin
          </Link>
          <h1 className="font-serif text-2xl font-semibold text-fg">
            Kurasi Manhaj &amp; Manajemen Kategori Kitab
          </h1>
          <p className="mt-0.5 text-xs text-fg-muted">
            Kontrol penuh 40+ disiplin ilmu yang tampil di publik serta kurasi kitab berbasis
            watchlist terverifikasi kurator (tanpa menghapus data riset).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-amber-50 px-3 py-1 font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
            Perlu Tinjauan: {data.stats.perluTinjauan}
          </span>
          <span className="rounded-full bg-rose-50 px-3 py-1 font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
            Disembunyikan: {data.stats.disembunyikan}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-line pb-3">
        <button
          type="button"
          onClick={() => setTab('manhaj')}
          className={`cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition ${
            tab === 'manhaj'
              ? 'bg-brand text-brand-fg'
              : 'bg-surface text-fg-secondary hover:bg-surface-soft'
          }`}
        >
          Kurasi Aliran / Watchlist
        </button>
        <button
          type="button"
          onClick={() => setTab('categories')}
          className={`cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition ${
            tab === 'categories'
              ? 'bg-brand text-brand-fg'
              : 'bg-surface text-fg-secondary hover:bg-surface-soft'
          }`}
        >
          Daftar Kategori ({data.categories.length})
        </button>
      </div>

      {tab === 'manhaj' ? (
        <div className="grid gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
          {/* Left Settings & Watchlist */}
          <section className="space-y-4 rounded-2xl border border-line bg-surface p-4">
            <div>
              <h2 className="font-serif text-base font-semibold text-fg">
                Kebijakan Tampilan Publik
              </h2>
              <p className="mt-0.5 text-[11px] text-fg-muted">
                Berlaku langsung pada katalog publik <code>/kitab</code>.
              </p>
              <div className="mt-3 space-y-2 text-xs">
                {(
                  [
                    {
                      id: 'show_all',
                      label: 'Tampilkan Semua Kitab',
                      desc: 'Seluruh koleksi tampil terbuka untuk riset lintas aliran.',
                    },
                    {
                      id: 'hide_flagged',
                      label: 'Utamakan Ahlussunnah (Sembunyikan yang Ditandai)',
                      desc: 'Kitab bertanda Perlu Tinjauan / Disembunyikan otomatis disembunyikan dari publik.',
                    },
                    {
                      id: 'label_flagged',
                      label: 'Tampilkan dengan Catatan Redaksi',
                      desc: 'Tetap tampil untuk perbandingan ilmiah dengan label peninjauan.',
                    },
                  ] as const
                ).map((opt) => (
                  <label
                    key={opt.id}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition ${
                      mode === opt.id
                        ? 'border-brand bg-brand-soft/60'
                        : 'border-line bg-surface-soft hover:border-line-strong'
                    }`}
                  >
                    <input
                      type="radio"
                      name="visibilityMode"
                      checked={mode === opt.id}
                      onChange={() => setMode(opt.id)}
                      className="mt-0.5 accent-brand"
                    />
                    <span>
                      <strong className="block text-fg">{opt.label}</strong>
                      <span className="text-[11px] text-fg-muted">{opt.desc}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="border-t border-line pt-4">
              <label
                htmlFor="watchlist-kw"
                className="mb-1 block text-xs font-bold text-fg"
              >
                Watchlist Nama Muallif / Penerbit / Frasa (1 per baris)
              </label>
              <textarea
                id="watchlist-kw"
                dir="rtl"
                lang="ar"
                rows={8}
                value={keywordsText}
                onChange={(e) => setKeywordsText(e.target.value)}
                className="font-arab w-full rounded-xl border border-line bg-surface-soft p-3 text-sm text-fg outline-none focus:border-brand"
              />
              <p className="mt-1 text-[10.5px] text-fg-muted">
                Pemindaian hanya menandai <strong>Perlu Tinjauan</strong> — keputusan akhir selalu
                di tangan kurator (anti salah blokir kitab klasik).
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <Button size="sm" onClick={saveSettings} loading={pending}>
                Simpan Pengaturan &amp; Watchlist
              </Button>
              <Button variant="outline" size="sm" onClick={scanNow} disabled={pending}>
                {pending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                Pindai Ulang Katalog Sekarang
              </Button>
            </div>
          </section>

          {/* Right Review Queue */}
          <section className="space-y-3 rounded-2xl border border-line bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif text-base font-semibold text-fg">
                Antrean Kitab Perlu Tinjauan ({data.flaggedBooks.length})
              </h2>
            </div>

            {data.flaggedBooks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line p-10 text-center text-xs text-fg-muted">
                <ShieldCheck className="mx-auto mb-2 h-8 w-8 text-emerald-600 opacity-70" />
                Belum ada kitab dalam antrean tinjauan. Klik{' '}
                <strong>Pindai Ulang Katalog Sekarang</strong> untuk menjalankan deteksi awal.
              </div>
            ) : (
              <div className="divide-y divide-line">
                {data.flaggedBooks.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p lang="ar" dir="rtl" className="font-arab text-base font-bold text-fg">
                        {b.titleAr}
                      </p>
                      <p className="text-[11px] text-fg-muted">
                        <span lang="ar" className="font-arab text-xs">
                          {b.authorNameAr}
                        </span>{' '}
                        · {b.categoryNameId}
                      </p>
                      {b.curationNote ? (
                        <p className="mt-0.5 inline-flex items-center gap-1 text-[10.5px] text-amber-700 dark:text-amber-300">
                          <ShieldAlert className="h-3 w-3 shrink-0" />
                          {b.curationNote}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setBookTag(b.id, 'ahlussunnah')}
                        className="cursor-pointer rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300"
                      >
                        Ahlussunnah
                      </button>
                      <button
                        type="button"
                        onClick={() => setBookTag(b.id, 'disembunyikan')}
                        className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                          b.curationTag === 'disembunyikan'
                            ? 'border-rose-500 bg-rose-600 text-white'
                            : 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300'
                        }`}
                      >
                        {b.curationTag === 'disembunyikan' ? 'Disembunyikan' : 'Sembunyikan'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="divide-y divide-line">
            {data.categories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-fg">
                    {cat.nameId}{' '}
                    <span className="ml-1 font-normal text-fg-muted">
                      ({cat.bookCount.toLocaleString('id-ID')} kitab)
                    </span>
                  </p>
                  <p lang="ar" dir="rtl" className="font-arab text-sm text-fg-secondary">
                    {cat.nameAr}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={pending}
                  onClick={() => toggleCategory(cat.id, !cat.isVisible)}
                  className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 font-semibold transition ${
                    cat.isVisible
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                      : 'border-line bg-surface-soft text-fg-muted'
                  }`}
                >
                  {cat.isVisible ? (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      Tampil
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      Sembunyi
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
