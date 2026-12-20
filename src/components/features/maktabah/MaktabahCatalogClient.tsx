'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Search } from 'lucide-react';
import { normalizeArabicSearch } from '@/lib/arabic';
import type { CoverTheme } from '@/lib/maktabah/categories';
import type { CatalogBookCard } from '@/lib/maktabah/reader-service';
import { BookCover } from './BookCover';

interface MaktabahCatalogClientProps {
  categories: { id: string; slug: string; nameAr: string; nameId: string; coverTheme: CoverTheme }[];
  books: CatalogBookCard[];
}

export function MaktabahCatalogClient({ categories, books }: MaktabahCatalogClientProps) {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const populatedCategoryIds = useMemo(
    () => new Set(books.map((b) => b.categoryId)),
    [books],
  );

  const visibleCategories = useMemo(() => {
    const primary = categories.filter((c) => populatedCategoryIds.has(c.id));
    return primary.length > 0 ? primary : categories.slice(0, 12);
  }, [categories, populatedCategoryIds]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qAr = normalizeArabicSearch(query);

    return books.filter((book) => {
      if (selectedCategory !== 'ALL' && book.categoryId !== selectedCategory) return false;
      if (!q) return true;
      const matchLatin =
        book.titleLatin.toLowerCase().includes(q) ||
        book.authorNameLatin.toLowerCase().includes(q) ||
        book.categoryNameId.toLowerCase().includes(q);
      const matchAr =
        qAr.length > 0 &&
        (normalizeArabicSearch(book.titleAr).includes(qAr) ||
          normalizeArabicSearch(book.authorNameAr).includes(qAr));
      return matchLatin || matchAr;
    });
  }, [books, query, selectedCategory]);

  return (
    <div className="space-y-7">
      {/* Search & Discipline Pills */}
      <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari judul kitab, pengarang, أو عنوان عربي…"
              className="h-10 w-full rounded-full border border-parchment-300 bg-white pr-4 pl-10 text-xs outline-none focus:border-emerald-700"
            />
          </div>

          <span className="text-xs font-medium text-ink-500">
            Menampilkan <strong className="text-emerald-950">{filtered.length}</strong> kitab
            dalam <strong>{categories.length}</strong> disiplin ilmu
          </span>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-parchment-200 pt-4">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              selectedCategory === 'ALL'
                ? 'bg-emerald-900 text-parchment-50'
                : 'border border-parchment-300 bg-white text-ink-700 hover:bg-parchment-100'
            }`}
          >
            Semua Disiplin ({books.length})
          </button>
          {visibleCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedCategory === cat.id
                  ? 'bg-emerald-900 text-parchment-50'
                  : 'border border-parchment-300 bg-white text-ink-700 hover:bg-parchment-100'
              }`}
            >
              {cat.nameId}
            </button>
          ))}
        </div>
      </div>

      {/* Bookshelf Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-parchment-300 bg-white p-12 text-center text-sm text-ink-500">
          Tidak ditemukan kitab yang cocok dengan kata kunci tersebut.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((book) => (
            <Link
              key={book.id}
              href={`/kitab/${book.slug}`}
              className="group flex flex-col rounded-2xl border border-parchment-300 bg-white p-4 shadow-xs transition hover:border-gold-400"
            >
              <BookCover
                titleAr={book.titleAr}
                titleLatin={book.titleLatin}
                authorNameLatin={book.authorNameLatin}
                categoryLabel={book.categoryNameId}
                theme={book.coverTheme}
              />

              <div className="mt-4 flex flex-1 flex-col justify-between">
                <div>
                  <h2 className="font-serif line-clamp-2 text-lg leading-snug font-semibold text-emerald-950 group-hover:text-emerald-700">
                    {book.titleLatin}
                  </h2>
                  <p className="mt-1 text-xs text-ink-500">{book.authorNameLatin}</p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-parchment-200 pt-2.5 text-[11px] text-ink-500">
                  <span>
                    {book.totalVolumes} jilid · {book.totalPages} hlm
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                    <BookOpen className="h-3.5 w-3.5" />
                    Baca
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
