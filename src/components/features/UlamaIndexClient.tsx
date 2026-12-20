'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import type { UlamaIndexPayload } from '@/lib/dal/ulama';
import { normalizeArabicSearch } from '@/lib/arabic';

type IndexTab = 'latin' | 'arabic' | 'province' | 'century' | 'field';

interface UlamaIndexClientProps {
  payload: UlamaIndexPayload;
}

export function UlamaIndexClient({ payload }: UlamaIndexClientProps) {
  const [tab, setTab] = useState<IndexTab>('latin');
  const [query, setQuery] = useState('');
  const [activeKey, setActiveKey] = useState<string>('ALL');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qAr = normalizeArabicSearch(query);

    return payload.entries.filter((entry) => {
      if (q) {
        const matchLatin =
          entry.fullName.toLowerCase().includes(q) ||
          (entry.pesantrenName?.toLowerCase().includes(q) ?? false) ||
          entry.works.some((w) => w.titleLatin.toLowerCase().includes(q));
        const matchAr =
          qAr.length > 0 &&
          ((entry.arabicName && normalizeArabicSearch(entry.arabicName).includes(qAr)) ||
            entry.works.some((w) => w.titleAr && normalizeArabicSearch(w.titleAr).includes(qAr)));
        if (!matchLatin && !matchAr) return false;
      }

      if (activeKey === 'ALL') return true;
      if (tab === 'latin') return entry.latinLetter === activeKey;
      if (tab === 'arabic') return entry.arabicLetter === activeKey;
      if (tab === 'province') return entry.provinceName === activeKey;
      if (tab === 'century') return String(entry.century ?? '') === activeKey;
      if (tab === 'field') return entry.fields.includes(activeKey);
      return true;
    });
  }, [payload.entries, query, activeKey, tab]);

  const latinLetters = useMemo(
    () => Array.from(new Set(payload.entries.map((e) => e.latinLetter))).sort(),
    [payload.entries],
  );
  const arabicLetters = useMemo(
    () =>
      Array.from(
        new Set(payload.entries.map((e) => e.arabicLetter).filter((v): v is string => Boolean(v))),
      ).sort(),
    [payload.entries],
  );

  return (
    <div className="space-y-6">
      {/* Control Bar */}
      <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:pb-0">
            {(
              [
                { id: 'latin', label: 'Indeks A–Z' },
                { id: 'arabic', label: 'الفهرس أ–ي' },
                { id: 'province', label: 'Per Wilayah' },
                { id: 'century', label: 'Per Abad' },
                { id: 'field', label: 'Per Bidang Ilmu' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setActiveKey('ALL');
                }}
                className={`h-9 shrink-0 cursor-pointer rounded-full px-4 text-xs font-semibold transition ${
                  tab === t.id
                    ? 'bg-brand text-brand-fg'
                    : 'border border-line bg-surface-soft text-fg-secondary hover:bg-surface-elevated hover:text-fg'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-fg-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari ulama, kitab, أو اسم عربي…"
              className="h-9 w-full rounded-full border border-line bg-surface-soft pr-3 pl-9 text-xs text-fg placeholder:text-fg-muted outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </div>
        </div>

        {/* Sub-Filter Pills */}
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-4">
          <button
            type="button"
            onClick={() => setActiveKey('ALL')}
            className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
              activeKey === 'ALL'
                ? 'bg-gold-500 text-emerald-950'
                : 'border border-line bg-surface-soft text-fg-secondary hover:text-fg'
            }`}
          >
            Semua ({payload.entries.length})
          </button>

          {tab === 'latin'
            ? latinLetters.map((letter) => (
                <button
                  key={letter}
                  type="button"
                  onClick={() => setActiveKey(letter)}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    activeKey === letter
                      ? 'bg-gold-500 text-emerald-950'
                      : 'border border-line bg-surface-soft text-fg-secondary hover:text-fg'
                  }`}
                >
                  {letter}
                </button>
              ))
            : null}

          {tab === 'arabic'
            ? arabicLetters.map((letter) => (
                <button
                  key={letter}
                  type="button"
                  lang="ar"
                  onClick={() => setActiveKey(letter)}
                  className={`font-arab cursor-pointer rounded-md px-2.5 py-0.5 text-sm font-semibold transition ${
                    activeKey === letter
                      ? 'bg-gold-500 text-emerald-950'
                      : 'border border-line bg-surface-soft text-fg-secondary hover:text-fg'
                  }`}
                >
                  {letter}
                </button>
              ))
            : null}

          {tab === 'province'
            ? payload.provinceCounts.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => setActiveKey(p.name)}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    activeKey === p.name
                      ? 'bg-gold-500 text-emerald-950'
                      : 'border border-line bg-surface-soft text-fg-secondary hover:text-fg'
                  }`}
                >
                  {p.name} ({p.count})
                </button>
              ))
            : null}

          {tab === 'century'
            ? payload.centuryCounts.map((c) => (
                <button
                  key={c.century}
                  type="button"
                  onClick={() => setActiveKey(String(c.century))}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    activeKey === String(c.century)
                      ? 'bg-gold-500 text-emerald-950'
                      : 'border border-line bg-surface-soft text-fg-secondary hover:text-fg'
                  }`}
                >
                  Abad ke-{c.century} ({c.count})
                </button>
              ))
            : null}

          {tab === 'field'
            ? payload.fieldCounts.map((f) => (
                <button
                  key={f.field}
                  type="button"
                  onClick={() => setActiveKey(f.field)}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    activeKey === f.field
                      ? 'bg-gold-500 text-emerald-950'
                      : 'border border-line bg-surface-soft text-fg-secondary hover:text-fg'
                  }`}
                >
                  {f.field} ({f.count})
                </button>
              ))
            : null}
        </div>
      </div>

      {/* Indexed Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((entry) => (
          <article
            key={entry.slug}
            className="flex flex-col justify-between rounded-2xl border border-line bg-surface p-5 shadow-xs transition hover:border-line-strong"
          >
            <div>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link
                    href={`/ulama/${entry.slug}`}
                    className="font-serif text-xl font-semibold text-fg transition hover:text-brand"
                  >
                    {entry.fullName}
                  </Link>
                  {entry.epithet ? (
                    <p className="text-xs italic text-accent-gold">{entry.epithet}</p>
                  ) : null}
                </div>
                {entry.arabicName ? (
                  <span lang="ar" dir="rtl" className="font-arab text-base text-brand">
                    {entry.arabicName}
                  </span>
                ) : null}
              </div>

              <p className="mt-2 text-xs text-fg-muted">
                {[entry.regencyName, entry.provinceName].filter(Boolean).join(', ')} ·{' '}
                {entry.spanLabel}
                {entry.century ? ` · Abad ${entry.century}` : ''}
              </p>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {entry.fields.map((f) => (
                  <span
                    key={f}
                    className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[10.5px] font-semibold text-brand"
                  >
                    {f}
                  </span>
                ))}
              </div>

              {entry.works.length > 0 ? (
                <div className="mt-4 border-t border-dashed border-line pt-3">
                  <p className="mb-1.5 text-[10.5px] font-bold tracking-wide text-fg-muted uppercase">
                    Karya Utama ({entry.works.length})
                  </p>
                  <ul className="space-y-1 text-xs text-fg-secondary">
                    {entry.works.slice(0, 4).map((w) => (
                      <li key={w.titleLatin} className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate">• {w.titleLatin}</span>
                        <span className="shrink-0 text-[10.5px] text-fg-muted">{w.field}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>

            <div className="mt-4 flex justify-end">
              <Link
                href={`/ulama/${entry.slug}`}
                className="text-xs font-semibold text-brand hover:underline"
              >
                Lihat Biografi &amp; Sanad →
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
