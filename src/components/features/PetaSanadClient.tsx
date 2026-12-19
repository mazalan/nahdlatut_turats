'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { SanadHub } from '@/lib/data/seed-content';

export function PetaSanadClient({ hubs }: { hubs: readonly SanadHub[] }) {
  const [selectedId, setSelectedId] = useState(hubs[0]?.id ?? 'jombang');
  const active = hubs.find((h) => h.id === selectedId) ?? hubs[0];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-gold-400 bg-gradient-to-br from-emerald-950 to-emerald-900 p-7 text-parchment-50 shadow-md">
        <p className="text-xs font-bold tracking-wider text-gold-300 uppercase">
          Simpul Utama Jaringan Keilmuan
        </p>
        <h2 className="font-serif mt-1 text-2xl font-semibold">Pilih Wilayah / Simpul Sanad</h2>

        <svg
          viewBox="0 0 900 120"
          className="mt-5 h-auto w-full"
          aria-label="Diagram alur sanad Haramain ke Nusantara"
        >
          <path
            d="M80 60 Q260 15 440 60 T820 60"
            fill="none"
            stroke="#D4B062"
            strokeWidth="2"
            strokeDasharray="6 6"
          />
          {[
            { cx: 80, cy: 60, label: 'Makkah', r: 10 },
            { cx: 240, cy: 39, label: 'Aceh', r: 8 },
            { cx: 400, cy: 54, label: 'Banten', r: 9 },
            { cx: 560, cy: 70, label: 'Semarang', r: 9 },
            { cx: 700, cy: 78, label: 'Jombang', r: 11 },
            { cx: 820, cy: 60, label: 'Martapura', r: 9 },
          ].map((node) => (
            <g key={node.label}>
              <circle cx={node.cx} cy={node.cy} r={node.r} fill="#D4B062" />
              <text
                x={node.cx}
                y={node.cy + 36}
                fill="#FDFBF6"
                fontSize="12.5"
                textAnchor="middle"
              >
                {node.label}
              </text>
            </g>
          ))}
        </svg>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {hubs.map((hub) => (
            <button
              key={hub.id}
              type="button"
              onClick={() => setSelectedId(hub.id)}
              className={`rounded-xl border p-4 text-left transition ${
                hub.id === selectedId
                  ? 'border-gold-300 bg-gold-400/25'
                  : 'border-gold-400/35 bg-white/5 hover:border-gold-300/70'
              }`}
            >
              <strong className="block text-sm text-gold-300">{hub.title.split('(')[0]}</strong>
              <small className="text-[11px] text-parchment-50/80">{hub.stats}</small>
            </button>
          ))}
        </div>
      </div>

      {active ? (
        <section className="rounded-2xl border border-gold-400 bg-parchment-50 p-6 shadow-sm">
          <p className="text-xs font-bold tracking-wider text-gold-600 uppercase">
            Detail Simpul Terpilih
          </p>
          <h3 className="font-serif mt-1 text-2xl font-semibold text-emerald-950">
            {active.title}
          </h3>
          <p className="mt-2 text-sm text-ink-500">{active.description}</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl bg-parchment-100 p-4 text-xs">
              <strong className="block text-emerald-950">Tokoh Kunci</strong>
              <span className="mt-1 block text-ink-700">{active.keyFigures}</span>
            </div>
            <div className="rounded-xl bg-parchment-100 p-4 text-xs">
              <strong className="block text-emerald-950">Naskah Unggulan</strong>
              <span className="mt-1 block text-ink-700">{active.manuscripts}</span>
            </div>
          </div>
          <Link
            href="/ulama"
            className="mt-5 inline-flex h-9 items-center rounded-full bg-emerald-900 px-4 text-xs font-semibold text-parchment-50 transition hover:bg-emerald-800"
          >
            Lihat Semua Ulama di Wilayah Ini →
          </Link>
        </section>
      ) : null}
    </div>
  );
}
