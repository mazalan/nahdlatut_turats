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
      <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5">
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
                className={`h-9 rounded-full px-4 text-xs font-semibold transition ${
                  tab === t.id
                    ? 'bg-emerald-900 text-parchment-50'
                    : 'border border-parchment-300 bg-white text-ink-700 hover:bg-parchment-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari ulama, kitab, أو اسم عربي…"
              className="h-9 w-full rounded-full border border-parchment-300 bg-white pr-3 pl-9 text-xs outline-none focus:border-emerald-700"
            />
          </div>
        </div>

        {/* Sub-Filter Pills */}
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-parchment-200 pt-4">
          <button
            type="button"
            onClick={() => setActiveKey('ALL')}
            className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
              activeKey === 'ALL'
                ? 'bg-gold-500 text-emerald-950'
                : 'bg-white text-ink-700 ring-1 ring-parchment-300'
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
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                    activeKey === letter
                      ? 'bg-gold-500 text-emerald-950'
                      : 'bg-white text-ink-700 ring-1 ring-parchment-300'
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
                  className={`font-arab rounded-md px-2.5 py-0.5 text-sm font-semibold ${
                    activeKey === letter
                      ? 'bg-gold-500 text-emerald-950'
                      : 'bg-white text-ink-700 ring-1 ring-parchment-300'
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
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                    activeKey === p.name
                      ? 'bg-gold-500 text-emerald-950'
                      : 'bg-white text-ink-700 ring-1 ring-parchment-300'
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
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                    activeKey === String(c.century)
                      ? 'bg-gold-500 text-emerald-950'
                      : 'bg-white text-ink-700 ring-1 ring-parchment-300'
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
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                    activeKey === f.field
                      ? 'bg-gold-500 text-emerald-950'
                      : 'bg-white text-ink-700 ring-1 ring-parchment-300'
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
            className="flex flex-col justify-between rounded-2xl border border-parchment-300 bg-white p-5 shadow-xs transition hover:border-gold-400"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Link
                    href={`/ulama/${entry.slug}`}
                    className="font-serif text-xl font-semibold text-emerald-950 hover:text-emerald-700"
                  >
                    {entry.fullName}
                  </Link>
                  {entry.epithet ? (
                    <p className="text-xs italic text-[#8a5a10]">{entry.epithet}</p>
                  ) : null}
                </div>
                {entry.arabicName ? (
                  <span lang="ar" dir="rtl" className="font-arab text-base text-emerald-900">
                    {entry.arabicName}
                  </span>
                ) : null}
              </div>

              <p className="mt-2 text-xs text-ink-500">
                {[entry.regencyName, entry.provinceName].filter(Boolean).join(', ')} ·{' '}
                {entry.spanLabel}
                {entry.century ? ` · Abad ${entry.century}` : ''}
              </p>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {entry.fields.map((f) => (
                  <span
                    key={f}
                    className="rounded-full bg-emerald-soft px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-900"
                  >
                    {f}
                  </span>
                ))}
              </div>

              {entry.works.length > 0 ? (
                <div className="mt-4 border-t border-dashed border-parchment-200 pt-3">
                  <p className="mb-1.5 text-[10.5px] font-bold uppercase tracking-wide text-ink-500">
                    Karya Utama ({entry.works.length})
                  </p>
                  <ul className="space-y-1 text-xs text-ink-700">
                    {entry.works.slice(0, 4).map((w) => (
                      <li key={w.titleLatin} className="flex items-center justify-between gap-2">
                        <span>• {w.titleLatin}</span>
                        <span className="text-[10.5px] text-ink-500">{w.field}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>

            <div className="mt-4 flex justify-end">
              <Link
                href={`/ulama/${entry.slug}`}
                className="text-xs font-semibold text-emerald-800 hover:underline"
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
