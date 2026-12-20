'use client';

import { useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { parseAsInteger, parseAsString, useQueryState } from 'nuqs';
import { ChevronLeft, ChevronRight, Clock, Search } from 'lucide-react';
import type { WacanaArticle, WacanaCategory } from '@/lib/data/seed-content';
import { slugifyAuthorName } from '@/lib/editorial/toc';
import type { WacanaSettings } from '@/lib/validators/settings';

const TABS: readonly { key: 'all' | WacanaCategory; label: string }[] = [
  { key: 'all', label: 'Semua Wacana' },
  { key: 'artikel', label: 'Artikel / Kajian' },
  { key: 'berita', label: 'Berita & Kegiatan' },
  { key: 'resensi', label: 'Resensi Kitab' },
  { key: 'kajian_sanad', label: 'Kajian Sanad' },
];

export function WacanaFilterClient({
  articles,
  settings,
}: {
  articles: readonly WacanaArticle[];
  settings: WacanaSettings;
}) {
  const [categoryParam, setCategoryParam] = useQueryState(
    'kategori',
    parseAsString.withDefault('all'),
  );
  const [sortParam, setSortParam] = useQueryState(
    'urut',
    parseAsString.withDefault(settings.defaultSort),
  );
  const [searchQuery, setSearchQuery] = useQueryState('q', parseAsString.withDefault(''));
  const [page, setPage] = useQueryState('page', parseAsInteger.withDefault(1));

  const activeCategory = TABS.some((t) => t.key === categoryParam)
    ? (categoryParam as 'all' | WacanaCategory)
    : 'all';

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = articles.filter((item) => {
      if (activeCategory !== 'all' && item.category !== activeCategory) return false;
      if (q) {
        const hay = `${item.title} ${item.excerpt} ${item.authorName} ${item.categoryLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortParam === 'oldest') return a.publishedAt.localeCompare(b.publishedAt);
      if (sortParam === 'title') return a.title.localeCompare(b.title, 'id');
      return b.publishedAt.localeCompare(a.publishedAt);
    });
  }, [articles, activeCategory, searchQuery, sortParam]);

  const perPage = Math.max(2, settings.perPage);
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const paginated = filtered.slice((currentPage - 1) * perPage, currentPage * perPage);

  const gridClass =
    settings.layout === 'grid-3'
      ? 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3'
      : settings.layout === 'list'
        ? 'flex flex-col gap-4'
        : 'grid gap-5 md:grid-cols-2';

  function handleCategoryChange(key: 'all' | WacanaCategory): void {
    void setCategoryParam(key === 'all' ? null : key);
    void setPage(null);
  }

  return (
    <div className="space-y-6">
      {/* Controls Strip */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {settings.showCategoryFilter ? (
          <div className="flex gap-2 overflow-x-auto pb-1" role="tablist">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeCategory === tab.key}
                onClick={() => handleCategoryChange(tab.key)}
                className={`h-9 shrink-0 cursor-pointer rounded-full border px-4 text-[12.5px] font-medium transition ${
                  activeCategory === tab.key
                    ? 'border-brand bg-brand font-semibold text-brand-fg'
                    : 'border-line bg-surface text-fg-secondary hover:border-line-strong hover:text-fg'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        ) : (
          <div />
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:w-56 sm:flex-none">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-fg-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                void setSearchQuery(e.target.value || null);
                void setPage(null);
              }}
              placeholder="Cari wacana…"
              className="h-9 w-full rounded-full border border-line bg-surface pr-3 pl-8 text-xs text-fg outline-none focus:border-brand"
            />
          </div>
          <select
            value={sortParam}
            onChange={(e) => {
              void setSortParam(e.target.value);
              void setPage(null);
            }}
            aria-label="Urutkan wacana"
            className="h-9 rounded-full border border-line bg-surface px-3 text-xs font-medium text-fg outline-none focus:border-brand"
          >
            <option value="newest">Terbaru</option>
            <option value="oldest">Terlama</option>
            <option value="title">Abjad (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Article Cards */}
      {paginated.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-surface p-12 text-center text-sm text-fg-muted">
          Tidak ada wacana yang cocok dengan filter atau kata kunci Anda.
        </div>
      ) : (
        <div className={gridClass}>
          {paginated.map((item) =>
            settings.layout === 'list' ? (
              <article
                key={item.slug}
                className="group grid overflow-hidden rounded-2xl border border-line bg-surface p-4 shadow-sm transition-colors hover:border-gold-400 sm:grid-cols-[240px_1fr] sm:gap-5"
              >
                <Link
                  href={`/wacana/${item.slug}`}
                  className="relative mb-3 block h-44 overflow-hidden rounded-xl bg-surface-soft sm:mb-0 sm:h-full sm:min-h-[156px]"
                >
                  <Image
                    src={item.imagePath}
                    alt={item.title}
                    fill
                    sizes="280px"
                    className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                </Link>
                <div className="flex flex-col justify-between">
                  <div>
                    <span className="inline-block rounded-full bg-accent-gold-soft px-2.5 py-0.5 text-[10.5px] font-bold text-accent-gold">
                      {item.categoryLabel}
                    </span>
                    <Link href={`/wacana/${item.slug}`}>
                      <h2 className="font-serif mt-2 text-xl leading-snug font-semibold text-fg transition-colors group-hover:text-brand">
                        {item.title}
                      </h2>
                    </Link>
                    {settings.showExcerpt ? (
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-fg-muted">
                        {item.excerpt}
                      </p>
                    ) : null}
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-fg-muted">
                    <div className="flex flex-wrap items-center gap-2">
                      {settings.showAuthor ? (
                        <Link
                          href={`/penulis/${slugifyAuthorName(item.authorName)}`}
                          className="font-medium text-fg-secondary hover:text-brand hover:underline"
                        >
                          {item.authorName}
                        </Link>
                      ) : null}
                      <span>· {item.publishedLabel}</span>
                      {settings.showReadTime ? (
                        <span className="inline-flex items-center gap-1">
                          · <Clock className="h-3 w-3" /> {item.readMinutes} mnt
                        </span>
                      ) : null}
                    </div>
                    <Link href={`/wacana/${item.slug}`} className="font-bold text-brand">
                      Baca →
                    </Link>
                  </div>
                </div>
              </article>
            ) : (
              <article
                key={item.slug}
                className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface p-5 shadow-sm transition-colors hover:border-gold-400 hover:shadow-md"
              >
                <Link
                  href={`/wacana/${item.slug}`}
                  className="relative mb-4 block h-44 w-full overflow-hidden rounded-xl bg-surface-soft"
                >
                  <Image
                    src={item.imagePath}
                    alt={item.title}
                    fill
                    sizes="(max-width: 768px) 100vw, 480px"
                    className="object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                </Link>
                <span className="w-fit rounded-full bg-accent-gold-soft px-2.5 py-0.5 text-[10.5px] font-bold text-accent-gold">
                  {item.categoryLabel}
                </span>
                <Link href={`/wacana/${item.slug}`}>
                  <h2 className="font-serif mt-2.5 text-xl leading-snug font-semibold text-fg transition-colors group-hover:text-brand">
                    {item.title}
                  </h2>
                </Link>
                {settings.showExcerpt ? (
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-fg-muted">
                    {item.excerpt}
                  </p>
                ) : null}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4 text-xs text-fg-muted">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {settings.showAuthor ? (
                      <Link
                        href={`/penulis/${slugifyAuthorName(item.authorName)}`}
                        className="font-medium text-fg-secondary hover:text-brand hover:underline"
                      >
                        {item.authorName}
                      </Link>
                    ) : null}
                    <span>· {item.publishedLabel}</span>
                    {settings.showReadTime ? <span>· {item.readMinutes} mnt</span> : null}
                  </div>
                  <Link href={`/wacana/${item.slug}`} className="font-bold text-brand">
                    Baca →
                  </Link>
                </div>
              </article>
            ),
          )}
        </div>
      )}

      {/* URL-Synced Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-xs">
        <p className="text-fg-muted">
          Menampilkan{' '}
          <strong className="text-fg">
            {filtered.length === 0 ? 0 : (currentPage - 1) * perPage + 1}–
            {Math.min(currentPage * perPage, filtered.length)}
          </strong>{' '}
          dari <strong className="text-fg">{filtered.length}</strong> wacana
        </p>

        {totalPages > 1 ? (
          <nav aria-label="Paginasi wacana" className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => {
                void setPage(currentPage - 1 <= 1 ? null : currentPage - 1);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-line bg-surface text-fg transition hover:border-gold-400 disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            {Array.from({ length: totalPages }).map((_, i) => {
              const p = i + 1;
              const isActive = p === currentPage;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    void setPage(p === 1 ? null : p);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex h-9 min-w-9 cursor-pointer items-center justify-center rounded-xl border px-2.5 font-semibold transition ${
                    isActive
                      ? 'border-brand bg-brand text-brand-fg shadow-xs'
                      : 'border-line bg-surface text-fg-secondary hover:border-gold-400 hover:text-fg'
                  }`}
                >
                  {p}
                </button>
              );
            })}

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => {
                void setPage(currentPage + 1);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-line bg-surface text-fg transition hover:border-gold-400 disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Halaman berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </nav>
        ) : null}
      </div>
    </div>
  );
}
