'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { BookOpen, Check, Copy, Loader2, Search, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import type { FederatedReferenceHit, FederatedSearchResponse } from '@/lib/maktabah/federated-search';
import { splitTextWithStabilo } from '@/lib/maktabah/highlight-matcher';

const SCOPES = [
  { id: 'all', label: 'Semua Bidang' },
  { id: 'hadis', label: 'Hadis' },
  { id: 'tafsir', label: 'Tafsir' },
  { id: 'fikih', label: 'Fikih' },
  { id: 'tarajim', label: 'Tarajim & Sirah' },
  { id: 'lughah', label: 'Lughah' },
] as const;

type ScopeId = (typeof SCOPES)[number]['id'];

export function MaktabahReferenceSearch() {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<ScopeId>('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<FederatedSearchResponse | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function runSearch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setError('Masukkan minimal 2 karakter kata atau frasa Arab.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const qs = new URLSearchParams({ q: trimmed, scope, limit: '12' });
      const res = await fetch(`/api/maktabah/search-references?${qs.toString()}`);
      const json = (await res.json()) as FederatedSearchResponse & { error?: string };
      if (!res.ok) {
        setError(json.error ?? 'Pencarian referensi gagal.');
        return;
      }
      setResponse(json);
    } catch {
      setError('Tidak dapat terhubung ke layanan pencarian saat ini.');
    } finally {
      setLoading(false);
    }
  }

  async function copyCitation(hit: FederatedReferenceHit) {
    try {
      await navigator.clipboard.writeText(`${hit.snippetAr}\n\n— ${hit.citationAr} (${hit.editionLabel})`);
      setCopiedId(hit.id);
      toast.success('Kutipan & sitasi berhasil disalin.');
      window.setTimeout(() => setCopiedId((prev) => (prev === hit.id ? null : prev)), 2000);
    } catch {
      toast.error('Gagal menyalin kutipan.');
    }
  }

  return (
    <div className="space-y-5">
      <form
        onSubmit={(e) => void runSearch(e)}
        className="rounded-2xl border border-line bg-surface p-4 shadow-xs sm:p-5"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-lg font-semibold text-fg sm:text-xl">
              Pencarian Isi Referensi &amp; Takhrij
            </h2>
            <p className="text-xs text-fg-muted">
              Telusuri ibarah, hadis, atau definisi fikih lintas seluruh cetakan kitab secara instan
              dan ringan.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/50 bg-accent-gold-soft px-2.5 py-1 text-[11px] font-semibold text-fg">
            <Sparkles className="h-3.5 w-3.5 text-accent-gold" />
            Lintas Cetakan
          </span>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-fg-muted" />
            <input
              type="search"
              dir="rtl"
              lang="ar"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث عن عبارة أو حديث أو مسألة فقهية…"
              className="font-arab h-11 w-full rounded-xl border border-line bg-surface-soft pr-4 pl-10 text-base text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-brand-fg transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            {loading ? 'Mencari…' : 'Cari Referensi'}
          </button>
        </div>

        <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-0.5">
          {SCOPES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setScope(s.id)}
              className={`shrink-0 cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition ${
                scope === s.id
                  ? 'border-brand bg-brand text-brand-fg'
                  : 'border-line bg-surface-soft text-fg-secondary hover:border-line-strong'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {error ? (
          <p className="mt-3 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
            {error}
          </p>
        ) : null}
      </form>

      {loading ? (
        <div className="space-y-3" aria-live="polite" aria-busy="true">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-soft">
            <motion.div
              className="h-full w-1/3 rounded-full bg-brand"
              animate={{ x: ['-100%', '350%'] }}
              transition={{ duration: 1.25, repeat: Infinity, ease: 'easeInOut' }}
            />
          </div>
          {[1, 2, 3].map((k) => (
            <div key={k} className="animate-pulse rounded-2xl border border-line bg-surface p-4">
              <div className="mb-2 h-4 w-1/3 rounded bg-surface-elevated" />
              <div className="mb-1.5 h-3.5 w-full rounded bg-surface-soft" />
              <div className="h-3.5 w-4/5 rounded bg-surface-soft" />
            </div>
          ))}
        </div>
      ) : response ? (
        response.hits.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center">
            <BookOpen className="mx-auto mb-2 h-8 w-8 text-fg-muted opacity-50" />
            <p className="text-sm font-semibold text-fg">Tidak ditemukan kecocokan</p>
            <p className="mt-1 text-xs text-fg-muted">
              Coba kata kunci Arab yang lebih singkat atau ganti pilihan bidang.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-fg-muted">
              <div className="flex flex-wrap items-center gap-2">
                <span>
                  Menampilkan <strong className="text-fg">{response.hits.length}</strong> rujukan
                  untuk <span className="font-arab text-sm text-fg">{response.query}</span>
                </span>
                {response.editionCounts ? (
                  <span className="inline-flex flex-wrap items-center gap-1">
                    {response.editionCounts.local > 0 ? (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                        Tersimpan: {response.editionCounts.local}
                      </span>
                    ) : null}
                    {response.editionCounts.cet1 > 0 ? (
                      <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[10.5px] font-semibold text-fg-secondary">
                        Cet. 1: {response.editionCounts.cet1}
                      </span>
                    ) : null}
                    {response.editionCounts.cet2 > 0 ? (
                      <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[10.5px] font-semibold text-fg-secondary">
                        Cet. 2: {response.editionCounts.cet2}
                      </span>
                    ) : null}
                    {response.editionCounts.cet3 > 0 ? (
                      <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[10.5px] font-semibold text-fg-secondary">
                        Cet. 3: {response.editionCounts.cet3}
                      </span>
                    ) : null}
                  </span>
                ) : null}
              </div>
              {response.cached ? (
                <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10.5px] font-semibold text-brand">
                  Instan (Cache)
                </span>
              ) : null}
            </div>

            {response.hits.map((hit) => (
              <article
                key={hit.id}
                className="rounded-2xl border border-line bg-surface p-4 shadow-2xs transition hover:border-line-strong"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 lang="ar" dir="rtl" className="font-arab text-base font-bold text-fg">
                      {hit.bookTitleAr}
                    </h3>
                    <p lang="ar" dir="rtl" className="font-arab text-xs text-fg-muted">
                      {hit.authorNameAr}
                      {hit.volumeNumber ? ` · ج ${hit.volumeNumber}` : ''} · ص {hit.pageNumber}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full border border-line bg-surface-soft px-2.5 py-0.5 text-[10.5px] font-semibold text-fg-secondary">
                      {hit.editionLabel}
                    </span>
                    {hit.isLocalCached ? (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                        Tersimpan
                      </span>
                    ) : null}
                  </div>
                </div>

                <p
                  lang="ar"
                  dir="rtl"
                  className="font-arab rounded-xl bg-surface-soft px-3.5 py-2.5 text-[15.5px] leading-[1.9] text-fg"
                >
                  {splitTextWithStabilo(hit.snippetAr, [
                    { selectedTextAr: response.query, highlightColor: 'search' },
                  ]).map((sp, i) =>
                    sp.highlightColor ? (
                      <mark
                        key={i}
                        className="rounded-[3px] bg-amber-300/75 px-0.5 font-bold text-emerald-950 dark:bg-gold-500/40 dark:text-gold-200"
                      >
                        {sp.text}
                      </mark>
                    ) : (
                      <span key={i}>{sp.text}</span>
                    ),
                  )}
                </p>

                <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => void copyCitation(hit)}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs font-medium text-fg transition hover:border-brand hover:text-brand"
                  >
                    {copiedId === hit.id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedId === hit.id ? 'Tersalin' : 'Salin Sitasi'}
                  </button>
                  {hit.bookSlug ? (
                    <Link
                      href={`/kitab/${hit.bookSlug}?p=${hit.pageNumber}${hit.volumeNumber ? `&v=${hit.volumeNumber}` : ''}&ed=${hit.editionCode}&q=${encodeURIComponent(response.query)}`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand px-3.5 text-xs font-semibold text-brand-fg transition hover:bg-brand-hover"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Buka Halaman
                    </Link>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )
      ) : null}
    </div>
  );
}
