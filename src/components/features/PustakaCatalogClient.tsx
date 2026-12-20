'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { filterManuscripts, type ManuscriptRecord } from '@/lib/data/turats-data';

export function PustakaCatalogClient({ items }: { items: readonly ManuscriptRecord[] }) {
  const [script, setScript] = useState('');
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState('');

  const filtered = useMemo(
    () =>
      filterManuscripts(items, {
        script: script || undefined,
        status: status || undefined,
        query: query || undefined,
      }),
    [items, script, status, query],
  );

  return (
    <div>
      <div className="mb-6 grid gap-3 rounded-2xl border border-line bg-surface p-4 shadow-sm sm:grid-cols-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari judul kitab, kode NT-..., pengarang..."
          className="h-10 rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg placeholder:text-fg-muted outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
        />
        <select
          value={script}
          onChange={(e) => setScript(e.target.value)}
          aria-label="Filter Aksara"
          className="h-10 rounded-xl border border-line bg-surface-soft px-3 text-xs font-medium text-fg outline-none focus:border-brand"
        >
          <option value="">Semua Aksara</option>
          <option value="pegon">Pegon Jawa</option>
          <option value="arab">Arab</option>
          <option value="jawi">Melayu Jawi</option>
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Filter Status"
          className="h-10 rounded-xl border border-line bg-surface-soft px-3 text-xs font-medium text-fg outline-none focus:border-brand"
        >
          <option value="">Semua Status</option>
          <option value="digital">Terverifikasi · Digital</option>
          <option value="verified">Terverifikasi</option>
          <option value="restoration">Dalam Restorasi</option>
        </select>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((m) => (
          <article
            key={m.slug}
            className="flex flex-col rounded-2xl border border-line bg-surface p-5 shadow-sm transition hover:border-line-strong hover:shadow-md"
          >
            <Image
              src={m.coverImage}
              alt={m.title}
              width={640}
              height={360}
              className="mb-3.5 h-40 w-full rounded-xl border border-line object-cover"
            />
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[10.5px] font-bold text-brand">
                {m.inventoryCode}
              </span>
              <span className="rounded-full bg-accent-gold-soft px-2.5 py-0.5 text-[10.5px] font-bold text-accent-gold">
                {m.scriptLabel}
              </span>
            </div>
            <h2 className="font-serif mt-2.5 text-lg font-semibold text-fg">{m.title}</h2>
            <p className="mt-1 text-xs text-fg-muted">
              {m.authorName} · {m.totalPages} hlm · {m.collectionOwner}
            </p>
            <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
              <Link
                href={`/pustaka/${m.slug}`}
                className="inline-flex h-9 items-center rounded-full bg-brand px-3.5 text-xs font-semibold text-brand-fg transition hover:bg-brand-hover"
              >
                Baca Digital →
              </Link>
              <Link
                href="/inventaris"
                className="inline-flex h-9 items-center rounded-full border border-line px-3 text-xs font-semibold text-fg transition hover:border-accent-gold"
              >
                Kodikologi
              </Link>
            </div>
          </article>
        ))}

        {filtered.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-line bg-surface p-8 text-center text-sm text-fg-muted">
            Tidak ada manuskrip yang cocok dengan filter tersebut.
          </div>
        ) : null}
      </div>
    </div>
  );
}
