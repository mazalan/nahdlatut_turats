'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import type { WacanaArticle, WacanaCategory } from '@/lib/data/seed-content';

const TABS: readonly { key: 'all' | WacanaCategory; label: string }[] = [
  { key: 'all', label: 'Semua Wacana' },
  { key: 'artikel', label: 'Artikel / Kajian' },
  { key: 'berita', label: 'Berita & Kegiatan' },
  { key: 'resensi', label: 'Resensi Kitab' },
  { key: 'kajian_sanad', label: 'Kajian Sanad' },
];

export function WacanaFilterClient({ articles }: { articles: readonly WacanaArticle[] }) {
  const [active, setActive] = useState<'all' | WacanaCategory>('all');
  const filtered =
    active === 'all' ? articles : articles.filter((item) => item.category === active);

  return (
    <div>
      <div className="mb-6 flex gap-2 overflow-x-auto pb-1" role="tablist">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={active === tab.key}
            onClick={() => setActive(tab.key)}
            className={`h-9 shrink-0 rounded-full border px-4 text-[12.5px] font-medium transition ${
              active === tab.key
                ? 'border-emerald-900 bg-emerald-900 font-semibold text-parchment-50'
                : 'border-parchment-300 bg-parchment-50 text-ink-700 hover:border-gold-500'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {filtered.map((item) => (
          <Link
            key={item.slug}
            href={`/wacana/${item.slug}`}
            className="group block overflow-hidden rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm transition hover:border-gold-400 hover:shadow-md"
          >
            <Image
              src={item.imagePath}
              alt={item.title}
              width={640}
              height={360}
              className="mb-4 h-44 w-full rounded-xl object-cover object-top transition duration-300 group-hover:scale-[1.02]"
            />
            <span className="inline-block rounded-full bg-gold-soft px-2.5 py-0.5 text-[10.5px] font-bold text-[#8a5a10]">
              {item.categoryLabel}
            </span>
            <h2 className="font-serif mt-2.5 text-xl leading-snug font-semibold text-emerald-950 group-hover:text-emerald-800">
              {item.title}
            </h2>
            <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-500">{item.excerpt}</p>
            <div className="mt-3 flex items-center justify-between text-xs text-ink-500">
              <span>
                {item.authorName} · {item.publishedLabel}
              </span>
              <span className="font-bold text-emerald-900">Baca →</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
