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
      <div className="mb-6 grid gap-3 rounded-2xl border border-parchment-300 bg-parchment-50 p-4 shadow-sm sm:grid-cols-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari judul kitab, kode NT-..., pengarang..."
          className="h-10 rounded-lg border border-parchment-300 bg-white px-3 text-xs"
        />
        <select
          value={script}
          onChange={(e) => setScript(e.target.value)}
          aria-label="Filter Aksara"
          className="h-10 rounded-lg border border-parchment-300 bg-white px-3 text-xs font-medium"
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
          className="h-10 rounded-lg border border-parchment-300 bg-white px-3 text-xs font-medium"
        >
          <option value="">Semua Status</option>
          <option value="digital">Terverifikasi · Digital</option>
          <option value="verified">Terverifikasi</option>
          <option value="restoration">Dalam Restorasi</option>
        </select>
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((m) => (
          <article
            key={m.slug}
            className="flex flex-col rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm transition hover:border-gold-400 hover:shadow-md"
          >
            <Image
              src={m.coverImage}
              alt={m.title}
              width={640}
              height={360}
              className="mb-3.5 h-40 w-full rounded-xl border border-parchment-300 object-cover"
            />
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-full bg-emerald-soft px-2.5 py-0.5 text-[10.5px] font-bold text-[#0e5138]">
                {m.inventoryCode}
              </span>
              <span className="rounded-full bg-gold-soft px-2.5 py-0.5 text-[10.5px] font-bold text-[#8a5a10]">
                {m.scriptLabel}
              </span>
            </div>
            <h2 className="font-serif mt-2.5 text-lg font-semibold text-emerald-950">{m.title}</h2>
            <p className="mt-1 text-xs text-ink-500">
              {m.authorName} · {m.totalPages} hlm · {m.collectionOwner}
            </p>
            <div className="mt-auto flex items-center gap-2 pt-4">
              <Link
                href={`/pustaka/${m.slug}`}
                className="inline-flex h-8 items-center rounded-full bg-emerald-900 px-3.5 text-xs font-semibold text-parchment-50 hover:bg-emerald-800"
              >
                Baca Digital →
              </Link>
              <Link
                href="/inventaris"
                className="inline-flex h-8 items-center rounded-full border border-parchment-300 px-3 text-xs font-semibold text-emerald-900 hover:border-gold-500"
              >
                Kodikologi
              </Link>
            </div>
          </article>
        ))}

        {filtered.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-parchment-300 bg-parchment-50 p-8 text-center text-sm text-ink-500">
            Tidak ada manuskrip yang cocok dengan filter tersebut.
          </div>
        ) : null}
      </div>
    </div>
  );
}
