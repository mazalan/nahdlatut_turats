'use client';

import { useState } from 'react';
import type { TuratsEvent, TuratsEventType } from '@/lib/data/turats-data';

const FILTERS: readonly { key: 'all' | TuratsEventType; label: string }[] = [
  { key: 'all', label: 'Semua Agenda' },
  { key: 'webinar', label: 'Webinar Online' },
  { key: 'workshop', label: 'Workshop Filologi' },
  { key: 'festival', label: 'Festival & Seminar' },
];

export function AgendaClient({ events }: { events: readonly TuratsEvent[] }) {
  const [filter, setFilter] = useState<'all' | TuratsEventType>('all');
  const [registered, setRegistered] = useState<string[]>([]);

  const visible = filter === 'all' ? events : events.filter((e) => e.type === filter);

  function toggleRegister(slug: string) {
    setRegistered((prev) => (prev.includes(slug) ? prev : [...prev, slug]));
  }

  return (
    <div>
      <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`h-9 shrink-0 rounded-full border px-4 text-xs font-medium transition ${
              filter === f.key
                ? 'border-emerald-900 bg-emerald-900 font-semibold text-parchment-50'
                : 'border-parchment-300 bg-parchment-50 text-ink-700 hover:border-gold-500'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        {visible.map((ev) => {
          const isDone = registered.includes(ev.slug);
          return (
            <article
              key={ev.slug}
              className="flex flex-col rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm"
            >
              <span className="w-fit rounded-full bg-gold-soft px-2.5 py-0.5 text-[10.5px] font-bold text-[#8a5a10]">
                {ev.dateLabel}
              </span>
              <h2 className="font-serif mt-2.5 text-xl font-semibold text-emerald-950">
                {ev.title}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-500">{ev.description}</p>
              <p className="mt-2 text-[11.5px] font-medium text-ink-700">
                {ev.location} · {ev.quotaNote}
              </p>
              <button
                type="button"
                onClick={() => toggleRegister(ev.slug)}
                className={`mt-auto inline-flex h-9 w-fit items-center rounded-full px-4 pt-0 text-xs font-semibold transition ${
                  isDone
                    ? 'mt-4 bg-emerald-soft text-[#0e5138]'
                    : 'mt-4 bg-emerald-900 text-parchment-50 hover:bg-emerald-800'
                }`}
              >
                {isDone ? '✓ Terdaftar' : 'Daftar Sekarang'}
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
