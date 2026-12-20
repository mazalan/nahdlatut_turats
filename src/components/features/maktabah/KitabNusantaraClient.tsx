'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BookOpen, ChevronLeft, ChevronRight, Search, Sparkles } from 'lucide-react';
import { BookCover } from '@/components/features/maktabah/BookCover';
import { hasDistinctLatinTitle, isArabicDominant } from '@/lib/maktabah/info-parser';
import type { CatalogBookCard, PaginatedMaktabahBooksResult } from '@/lib/maktabah/reader-service';

interface KitabNusantaraClientProps {
  initialData: PaginatedMaktabahBooksResult;
}

export function KitabNusantaraClient({ initialData }: KitabNusantaraClientProps) {
  const [items, setItems] = useState<CatalogBookCard[]>(initialData.items);
  const [total, setTotal] = useState(initialData.total);
  const [page, setPage] = useState(initialData.page);
  const [totalPages, setTotalPages] = useState(initialData.totalPages);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);

  async function fetchPage(nextPage: number, q: string): Promise<void> {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        categoryId: 'mcat-41',
        page: String(nextPage),
        limit: '24',
      });
      if (q.trim()) qs.set('q', q.trim());
      const res = await fetch(`/api/maktabah/books?${qs.toString()}`);
      if (!res.ok) return;
      const json = (await res.json()) as PaginatedMaktabahBooksResult;
      setItems(json.items);
      setTotal(json.total);
      setPage(json.page);
      setTotalPages(json.totalPages);
    } finally {
      setLoading(false);
    }
  }

  function handleSearchSubmit(e: React.FormEvent<HTMLFormElement>): void {
    e.preventDefault();
    void fetchPage(1, query);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <form onSubmit={handleSearchSubmit} className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-fg-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari judul kitab Nusantara atau nama muallif..."
            className="h-10 w-full rounded-full border border-line bg-surface-soft pr-24 pl-10 text-xs text-fg outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15 sm:text-sm"
          />
          <button
            type="submit"
            className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-full bg-brand px-3.5 py-1.5 text-[11px] font-semibold text-brand-fg transition hover:bg-brand-hover"
          >
            Cari
          </button>
        </form>

        <p className="text-xs text-fg-muted">
          Menampilkan <strong className="text-fg">{items.length}</strong> dari{' '}
          <strong className="text-fg">{total.toLocaleString('id-ID')}</strong> kitab kategori{' '}
          <span className="font-semibold text-brand">Kitab Nusantara</span>
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="skeleton-shimmer h-72 rounded-2xl border border-line" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line-strong bg-surface p-10 text-center sm:p-14">
          <span className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
            <BookOpen className="h-6 w-6" />
          </span>
          <h2 className="font-serif text-xl font-semibold text-fg sm:text-2xl">
            Belum Ada Kitab dalam Kategori Kitab Nusantara
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-fg-muted sm:text-sm">
            Halaman ini menampilkan kitab secara manual berdasarkan kategori{' '}
            <strong className="text-fg">Kitab Nusantara</strong> (tanpa penandaan otomatis). Admin
            dapat memasukkan kitab melalui menu{' '}
            <strong className="text-fg">Maktabah Kitab</strong> atau saat menerbitkan hasil OCR di{' '}
            <strong className="text-fg">Studio Digitalisasi</strong>.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <Link
              href="/kitab"
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-5 text-xs font-semibold text-brand-fg transition hover:bg-brand-hover"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Jelajahi Semua Maktabah
            </Link>
            <Link
              href="/admin/maktabah"
              className="inline-flex h-10 items-center rounded-full border border-line bg-surface-soft px-5 text-xs font-semibold text-fg transition hover:border-line-strong"
            >
              Kelola di Admin Maktabah
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {items.map((book) => {
            const hasLatin = hasDistinctLatinTitle(book.titleAr, book.titleLatin);
            const authorIsAr = isArabicDominant(book.authorNameAr);
            return (
              <Link
                key={book.id}
                href={`/kitab/${book.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface p-3 shadow-xs transition duration-300 hover:border-gold-400 hover:shadow-md"
              >
                <div className="overflow-hidden rounded-xl transition-transform duration-300 group-hover:scale-[1.02]">
                  <BookCover
                    titleAr={book.titleAr}
                    titleLatin={book.titleLatin}
                    authorNameAr={book.authorNameAr}
                    authorNameLatin={book.authorNameLatin}
                    categoryLabel="Kitab Nusantara"
                    theme={book.coverTheme}
                  />
                </div>
                <div className="mt-3 flex flex-1 flex-col justify-between gap-2 text-right" dir="rtl">
                  <div>
                    <h2
                      lang="ar"
                      className="font-arab line-clamp-2 text-[17px] leading-[1.6] font-bold text-fg"
                    >
                      {book.titleAr}
                    </h2>
                    {hasLatin ? (
                      <p dir="ltr" className="mt-0.5 line-clamp-1 text-left text-xs font-semibold text-brand">
                        {book.titleLatin}
                      </p>
                    ) : null}
                  </div>
                  <div className="border-t border-line pt-2">
                    <p
                      lang={authorIsAr ? 'ar' : undefined}
                      className={`${authorIsAr ? 'font-arab text-[14px]' : 'text-xs font-medium'} line-clamp-1 text-fg-secondary`}
                    >
                      {book.authorNameAr}
                    </p>
                    <p dir="ltr" className="mt-0.5 text-left text-[10.5px] text-fg-muted">
                      {book.totalPages.toLocaleString('id-ID')} hlm · {book.totalVolumes} jilid
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => void fetchPage(page - 1, query)}
            className="inline-flex h-9 items-center gap-1 rounded-full border border-line bg-surface px-4 text-xs font-semibold text-fg transition hover:border-line-strong disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            Sebelumnya
          </button>
          <span className="px-3 font-mono text-xs font-semibold text-fg-muted">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => void fetchPage(page + 1, query)}
            className="inline-flex h-9 items-center gap-1 rounded-full border border-line bg-surface px-4 text-xs font-semibold text-fg transition hover:border-line-strong disabled:opacity-40"
          >
            Berikutnya
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
