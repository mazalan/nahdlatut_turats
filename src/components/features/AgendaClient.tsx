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

  function toggleRegister(slug: string): void {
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
            className={`h-9 shrink-0 cursor-pointer rounded-full border px-4 text-xs font-medium transition ${
              filter === f.key
                ? 'border-brand bg-brand font-semibold text-brand-fg'
                : 'border-line bg-surface text-fg-secondary hover:border-accent-gold hover:text-fg'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((ev) => {
          const isDone = registered.includes(ev.slug);
          return (
            <article
              key={ev.slug}
              className="flex flex-col rounded-2xl border border-line bg-surface p-5 shadow-sm transition hover:border-line-strong"
            >
              <span className="w-fit rounded-full bg-accent-gold-soft px-2.5 py-0.5 text-[10.5px] font-bold text-accent-gold">
                {ev.dateLabel}
              </span>
              <h2 className="font-serif mt-2.5 text-xl font-semibold text-fg">{ev.title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-fg-muted">{ev.description}</p>
              <p className="mt-2 text-[11.5px] font-medium text-fg-secondary">
                {ev.location} · {ev.quotaNote}
              </p>
              <button
                type="button"
                onClick={() => toggleRegister(ev.slug)}
                className={`mt-4 inline-flex h-10 w-fit cursor-pointer items-center rounded-full px-4 text-xs font-semibold transition ${
                  isDone
                    ? 'bg-brand-soft text-brand'
                    : 'bg-brand text-brand-fg hover:bg-brand-hover'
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
