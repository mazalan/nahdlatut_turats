'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BookOpen, Globe2, Loader2, Search } from 'lucide-react';
import { normalizeArabicSearch } from '@/lib/arabic';
import type { CoverTheme } from '@/lib/maktabah/categories';
import type { UnifiedDiscoveryItem } from '@/lib/maktabah/discovery';
import type { CatalogBookCard } from '@/lib/maktabah/reader-service';
import { BookCover } from './BookCover';

interface MaktabahCatalogClientProps {
  categories: { id: string; slug: string; nameAr: string; nameId: string; coverTheme: CoverTheme }[];
  books: CatalogBookCard[];
}

export function MaktabahCatalogClient({ categories, books }: MaktabahCatalogClientProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const [discoverBusy, setDiscoverBusy] = useState(false);
  const [importingKey, setImportingKey] = useState<string | null>(null);
  const [discoverResults, setDiscoverResults] = useState<UnifiedDiscoveryItem[] | null>(null);
  const [discoverNotice, setDiscoverNotice] = useState<string | null>(null);

  const populatedCategoryIds = useMemo(() => new Set(books.map((b) => b.categoryId)), [books]);

  const visibleCategories = useMemo(() => {
    const primary = categories.filter((c) => populatedCategoryIds.has(c.id));
    return primary.length > 0 ? primary : categories.slice(0, 12);
  }, [categories, populatedCategoryIds]);

  const filteredLocal = useMemo(() => {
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

  async function handleGlobalSearch(): Promise<void> {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setDiscoverNotice('Ketik minimal 2 huruf judul kitab atau nama pengarang.');
      return;
    }
    setDiscoverBusy(true);
    setDiscoverNotice(null);
    try {
      const qs = new URLSearchParams({ q: trimmed });
      const res = await fetch(`/api/maktabah/discover?${qs.toString()}`);
      const json = (await res.json()) as {
        items?: UnifiedDiscoveryItem[];
        archiveCount?: number;
        error?: string;
      };
      if (!res.ok || !json.items) {
        setDiscoverNotice(json.error ?? 'Pencarian khazanah daring belum tersedia saat ini.');
        return;
      }
      setDiscoverResults(json.items);
      if (json.items.length === 0) {
        setDiscoverNotice(`Tidak ditemukan kitab cocok untuk "${trimmed}".`);
      } else if ((json.archiveCount ?? 0) === 0) {
        setDiscoverNotice('Menampilkan hasil dari koleksi lokal.');
      }
    } catch {
      setDiscoverNotice('Koneksi ke indeks khazanah daring sedang tidak terjangkau.');
    } finally {
      setDiscoverBusy(false);
    }
  }

  async function handleOpenArchiveBook(item: UnifiedDiscoveryItem): Promise<void> {
    if (item.slug) {
      router.push(`/kitab/${item.slug}`);
      return;
    }
    setImportingKey(item.key);
    setDiscoverNotice(null);
    try {
      const res = await fetch('/api/maktabah/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titleAr: item.titleAr,
          authorNameAr: item.authorNameAr,
          shamelaBookId: item.shamelaBookId,
          turathBookId: item.turathBookId,
          shamelaCategoryId: item.shamelaCategoryId,
          totalPages: item.totalPages,
        }),
      });
      const json = (await res.json()) as { slug?: string; error?: string };
      if (!res.ok || !json.slug) {
        setDiscoverNotice(json.error ?? 'Gagal menyiapkan kitab.');
        return;
      }
      router.push(`/kitab/${json.slug}`);
    } catch {
      setDiscoverNotice('Gagal mendaftarkan kitab ke pustaka lokal.');
    } finally {
      setImportingKey(null);
    }
  }

  return (
    <div className="space-y-7">
      {/* Search & Discipline Pills */}
      <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleGlobalSearch();
            }}
            className="flex w-full max-w-2xl flex-wrap items-center gap-2"
          >
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-500" />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (!e.target.value.trim()) setDiscoverResults(null);
                }}
                placeholder="Cari judul kitab, pengarang, أو عنوان عربي…"
                className="h-10 w-full rounded-full border border-parchment-300 bg-white pr-4 pl-10 text-xs outline-none focus:border-emerald-700"
              />
            </div>

            <button
              type="submit"
              disabled={discoverBusy}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-emerald-900 px-4 text-xs font-semibold text-parchment-50 transition hover:bg-emerald-800 disabled:opacity-50"
            >
              {discoverBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Globe2 className="h-3.5 w-3.5" />
              )}
              Cari di Seluruh Khazanah
            </button>
          </form>

          <span className="text-xs font-medium text-ink-500">
            Menampilkan{' '}
            <strong className="text-emerald-950">
              {discoverResults ? discoverResults.length : filteredLocal.length}
            </strong>{' '}
            kitab · <strong>{categories.length}</strong> disiplin ilmu
          </span>
        </div>

        {discoverNotice ? (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
            {discoverNotice}
          </p>
        ) : null}

        {discoverResults ? (
          <div className="mt-3 flex items-center justify-between border-t border-parchment-200 pt-3 text-xs">
            <span className="text-ink-600">
              Menampilkan hasil pencarian terpadu (lokal + arsip daring).
            </span>
            <button
              type="button"
              onClick={() => setDiscoverResults(null)}
              className="font-semibold text-emerald-800 hover:underline"
            >
              Kembali ke Rak Lokal
            </button>
          </div>
        ) : (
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
        )}
      </div>

      {/* Unified Federated Discovery Results */}
      {discoverResults ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {discoverResults.map((item) => (
            <button
              key={item.key}
              type="button"
              disabled={importingKey === item.key}
              onClick={() => void handleOpenArchiveBook(item)}
              className="group flex flex-col rounded-2xl border border-parchment-300 bg-white p-4 text-left shadow-xs transition hover:border-gold-400 disabled:opacity-60"
            >
              <BookCover
                titleAr={item.titleAr}
                titleLatin={item.titleLatin}
                authorNameLatin={item.authorNameLatin}
                categoryLabel={item.categoryNameId}
                theme={item.coverTheme}
              />

              <div className="mt-4 flex flex-1 flex-col justify-between">
                <div>
                  <h2 className="font-serif line-clamp-2 text-lg leading-snug font-semibold text-emerald-950 group-hover:text-emerald-700">
                    {item.titleLatin}
                  </h2>
                  <p className="mt-1 text-xs text-ink-500">{item.authorNameLatin}</p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-parchment-200 pt-2.5 text-[11px]">
                  <span
                    className={`rounded-full px-2 py-0.5 font-semibold ${
                      item.source === 'local'
                        ? 'bg-emerald-soft text-emerald-900'
                        : 'bg-gold-soft text-[#8a5a10]'
                    }`}
                  >
                    {item.source === 'local' ? 'Siap Dibaca' : 'Arsip Daring'}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                    {importingKey === item.key ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Menyiapkan…
                      </>
                    ) : (
                      <>
                        <BookOpen className="h-3.5 w-3.5" />
                        Buka
                      </>
                    )}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : filteredLocal.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-parchment-300 bg-white p-12 text-center text-sm text-ink-500">
          Tidak ditemukan di rak lokal. Klik <strong>Cari di Seluruh Khazanah</strong> untuk
          menelusuri koleksi arsip daring.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredLocal.map((book) => (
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
