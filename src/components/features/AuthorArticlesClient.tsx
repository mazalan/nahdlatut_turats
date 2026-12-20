'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, BookOpen, Calendar, Clock } from 'lucide-react';
import type { AuthorArticleSummary } from '@/lib/dal/authors';

interface AuthorArticlesClientProps {
  authorName: string;
  articles: readonly AuthorArticleSummary[];
}

export function AuthorArticlesClient({ authorName, articles }: AuthorArticlesClientProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const categoryLabels = useMemo(() => {
    return Array.from(new Set(articles.map((a) => a.categoryLabel)));
  }, [articles]);

  const filtered = useMemo(() => {
    if (selectedCategory === 'ALL') return articles;
    return articles.filter((a) => a.categoryLabel === selectedCategory);
  }, [articles, selectedCategory]);

  if (articles.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
        <BookOpen className="mx-auto h-8 w-8 text-fg-muted" />
        <p className="mt-3 font-serif text-lg font-semibold text-fg">
          Belum ada wacana yang dipublikasikan
        </p>
        <p className="mt-1 text-sm text-fg-muted">
          Karya tulis dan kajian {authorName} yang telah terbit akan tampil otomatis di sini.
        </p>
      </div>
    );
  }

  const spotlight = filtered[0];
  const rest = filtered.slice(1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-fg">
            Karya &amp; Wacana Pilihan
          </h2>
          <p className="text-xs text-fg-muted">
            Menampilkan {filtered.length} dari {articles.length} publikasi oleh {authorName}
          </p>
        </div>

        {categoryLabels.length > 1 ? (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('ALL')}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedCategory === 'ALL'
                  ? 'bg-brand text-brand-fg shadow-xs'
                  : 'border border-line bg-surface text-fg-secondary hover:bg-surface-soft'
              }`}
            >
              Semua ({articles.length})
            </button>
            {categoryLabels.map((label) => (
              <button
                key={label}
                type="button"
                onClick={() => setSelectedCategory(label)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  selectedCategory === label
                    ? 'bg-brand text-brand-fg shadow-xs'
                    : 'border border-line bg-surface text-fg-secondary hover:bg-surface-soft'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Editorial Spotlight Card */}
      {spotlight ? (
        <Link
          href={`/wacana/${spotlight.slug}`}
          className="group grid overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-gold-400/80 hover:shadow-md md:grid-cols-[1.1fr_1fr]"
        >
          <div className="relative min-h-[220px] overflow-hidden bg-surface-soft">
            <Image
              src={spotlight.imagePath}
              alt={spotlight.title}
              fill
              sizes="(max-width: 768px) 100vw, 55vw"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <span className="absolute top-4 left-4 rounded-full bg-brand/90 px-3 py-1 text-[11px] font-semibold text-parchment-50 backdrop-blur-xs">
              {spotlight.categoryLabel}
            </span>
          </div>
          <div className="flex flex-col justify-between p-6 sm:p-7">
            <div>
              <span className="text-[11px] font-bold tracking-wider text-accent-gold uppercase">
                Tulisan Sorotan
              </span>
              <h3 className="font-serif mt-2 text-2xl leading-snug font-semibold text-fg transition-colors group-hover:text-brand">
                {spotlight.title}
              </h3>
              <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-fg-secondary">
                {spotlight.excerpt}
              </p>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-line pt-4 text-xs text-fg-muted">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {spotlight.publishedLabel}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {spotlight.readMinutes} menit
                </span>
              </div>
              <span className="inline-flex items-center gap-1 font-semibold text-brand">
                Baca <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </span>
            </div>
          </div>
        </Link>
      ) : null}

      {/* Remaining Editorial Cards */}
      {rest.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {rest.map((item) => (
            <Link
              key={item.slug}
              href={`/wacana/${item.slug}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-gold-400/70 hover:shadow-md"
            >
              <div className="relative h-44 w-full overflow-hidden bg-surface-soft">
                <Image
                  src={item.imagePath}
                  alt={item.title}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <span className="absolute top-3 left-3 rounded-full bg-surface/90 px-2.5 py-0.5 text-[10.5px] font-semibold text-fg backdrop-blur-xs">
                  {item.categoryLabel}
                </span>
              </div>
              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <h3 className="font-serif line-clamp-2 text-lg leading-snug font-semibold text-fg group-hover:text-brand">
                    {item.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-fg-secondary">
                    {item.excerpt}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-[11px] text-fg-muted">
                  <span>{item.publishedLabel}</span>
                  <span>{item.readMinutes} mnt baca</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
