'use client';

import Image from 'next/image';
import { Bookmark, ChevronLeft, ChevronRight, Minus, Plus, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import type { ManuscriptRecord } from '@/lib/data/turats-data';

type MobileTab = 'scan' | 'transcription' | 'tahqiq';

export function ManuscriptViewerClient({ manuscript }: { manuscript: ManuscriptRecord }) {
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [bookmarked, setBookmarked] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>('scan');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold-400/50 bg-emerald-950 px-5 py-3 text-parchment-50">
        <div>
          <strong className="font-serif text-base sm:text-lg">{manuscript.title}</strong>
          <p className="text-[11.5px] text-parchment-50/75">
            {manuscript.authorName} · {manuscript.inventoryCode} · Hal. {page} dari{' '}
            {manuscript.totalPages}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex h-8 items-center gap-1 rounded-full border border-gold-400/50 px-3 text-xs hover:bg-white/10"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Prev
          </button>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(manuscript.totalPages, p + 1))}
            className="inline-flex h-8 items-center gap-1 rounded-full bg-gold-400 px-3 text-xs font-bold text-emerald-950"
          >
            Next <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Mobile Tab Switcher */}
      <div className="flex gap-2 lg:hidden">
        {(
          [
            { id: 'scan', label: 'Scan Naskah' },
            { id: 'transcription', label: 'Transkripsi' },
            { id: 'tahqiq', label: 'Catatan Tahqiq' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMobileTab(tab.id)}
            className={`h-9 flex-1 rounded-full border text-xs font-semibold transition ${
              mobileTab === tab.id
                ? 'border-emerald-900 bg-emerald-900 text-parchment-50'
                : 'border-parchment-300 bg-parchment-50 text-ink-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Scan Pane */}
        <section
          className={`rounded-2xl border border-parchment-300 bg-parchment-50 p-5 ${
            mobileTab !== 'scan' ? 'hidden lg:block' : ''
          }`}
        >
          <p className="mb-3 text-[11px] font-bold tracking-wider text-gold-600 uppercase">
            High-Resolution Digital Manuscript Scan
          </p>
          <div className="overflow-hidden rounded-xl border border-gold-400 bg-[#1c2622] p-3">
            <Image
              src={manuscript.coverImage}
              alt={`${manuscript.title} halaman ${page}`}
              width={900}
              height={620}
              priority
              className="h-auto w-full rounded-lg transition-transform duration-200"
              style={{ transform: `scale(${zoom})` }}
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
              className="inline-flex h-8 items-center gap-1 rounded-full border border-parchment-300 px-3 text-xs font-semibold text-emerald-900"
            >
              <Plus className="h-3.5 w-3.5" /> Zoom
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.15).toFixed(2))))}
              className="inline-flex h-8 items-center gap-1 rounded-full border border-parchment-300 px-3 text-xs font-semibold text-emerald-900"
            >
              <Minus className="h-3.5 w-3.5" /> Perkecil
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="inline-flex h-8 items-center gap-1 rounded-full border border-parchment-300 px-3 text-xs font-semibold text-emerald-900"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
            <button
              type="button"
              onClick={() => setBookmarked((b) => !b)}
              className="inline-flex h-8 items-center gap-1 rounded-full bg-emerald-900 px-3.5 text-xs font-semibold text-parchment-50"
            >
              <Bookmark className="h-3.5 w-3.5" /> {bookmarked ? 'Tersimpan' : 'Bookmark'}
            </button>
          </div>
        </section>

        {/* Transcription + Tahqiq Pane */}
        <section
          className={`rounded-2xl border border-parchment-300 bg-parchment-50 p-5 ${
            mobileTab === 'scan' ? 'hidden lg:block' : ''
          }`}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-bold tracking-wider text-gold-600 uppercase">
              Transkripsi Paralel &amp; Transliterasi
            </p>
            <span className="rounded-full bg-emerald-soft px-2.5 py-0.5 text-[10.5px] font-bold text-[#0e5138]">
              Scholar Edition
            </span>
          </div>

          <div className={mobileTab === 'tahqiq' ? 'hidden lg:block' : ''}>
            {manuscript.sampleLines.map((row) => (
              <div key={row.line} className="border-b border-dashed border-parchment-300 py-3">
                <span className="text-[10.5px] font-bold text-gold-600">BARIS {row.line}</span>
                <p
                  lang="ar"
                  dir="rtl"
                  className="font-arab my-1 text-right text-2xl text-emerald-950"
                >
                  {row.arab}
                </p>
                <p className="text-xs italic text-ink-700">{row.latin}</p>
                <p className="mt-0.5 text-xs text-ink-500">{row.translation}</p>
              </div>
            ))}
          </div>

          <div
            className={`mt-4 rounded-xl border border-gold-400 bg-gold-soft p-4 text-xs leading-relaxed text-[#5c3d09] ${
              mobileTab === 'transcription' ? 'hidden lg:block' : ''
            }`}
          >
            <strong>Catatan Tahqiq:</strong> {manuscript.tahqiqNote}
          </div>
        </section>
      </div>

      <section className="flex flex-wrap justify-between gap-3 rounded-2xl border border-parchment-300 bg-parchment-50 px-5 py-4 text-xs text-ink-700">
        <span>
          <strong>Metadata Kodikologi:</strong> {manuscript.material} · {manuscript.dimensions} ·{' '}
          {manuscript.inkNotes}
        </span>
        <span>
          <strong>Sanad:</strong> {manuscript.sanadChain}
        </span>
      </section>
    </div>
  );
}
