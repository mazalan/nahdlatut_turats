'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, ChevronDown, ChevronUp, Loader2, Search } from 'lucide-react';
import { normalizeArabicSearch } from '@/lib/arabic';
import {
  MAKTABAH_CATEGORIES,
  MAKTABAH_RUMPUN,
  type CoverTheme,
} from '@/lib/maktabah/categories';
import type { UnifiedDiscoveryItem } from '@/lib/maktabah/discovery';
import type { CatalogBookCard } from '@/lib/maktabah/reader-service';
import { BookCover } from './BookCover';

interface MaktabahCatalogClientProps {
  categories: { id: string; slug: string; nameAr: string; nameId: string; coverTheme: CoverTheme }[];
  books: CatalogBookCard[];
}

const PAGE_SIZE = 24;

export function MaktabahCatalogClient({ categories, books }: MaktabahCatalogClientProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedRumpun, setSelectedRumpun] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [showAllCats, setShowAllCats] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [openingKey, setOpeningKey] = useState<string | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);

  // Debounce live auto-search (280ms)
  useEffect(() => {
    const id = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 280);
    return () => window.clearTimeout(id);
  }, [query]);

  const catIdToShamelaId = useMemo(
    () => new Map(MAKTABAH_CATEGORIES.map((c) => [c.id, c.shamelaCategoryId])),
    [],
  );

  // Count local books per category
  const countByCatId = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of books) {
      map.set(b.categoryId, (map.get(b.categoryId) ?? 0) + 1);
    }
    return map;
  }, [books]);

  // Categories belonging to the active Rumpun
  const activeRumpunObj = useMemo(
    () => MAKTABAH_RUMPUN.find((r) => r.id === selectedRumpun) ?? null,
    [selectedRumpun],
  );

  const rumpunCategories = useMemo(() => {
    if (!activeRumpunObj) return categories;
    const allowed = new Set(activeRumpunObj.categoryIds);
    return categories.filter((c) => {
      const sid = catIdToShamelaId.get(c.id);
      return sid !== undefined && allowed.has(sid);
    });
  }, [activeRumpunObj, categories, catIdToShamelaId]);

  const displayedCategories = showAllCats ? rumpunCategories : rumpunCategories.slice(0, 12);

  // Instant local filtering (<10ms)
  const filteredLocal = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qAr = normalizeArabicSearch(query);
    const allowedShamelaIds = activeRumpunObj ? new Set(activeRumpunObj.categoryIds) : null;

    return books.filter((book) => {
      if (selectedCategory !== 'ALL' && book.categoryId !== selectedCategory) return false;
      if (selectedCategory === 'ALL' && allowedShamelaIds) {
        const sid = catIdToShamelaId.get(book.categoryId);
        if (sid === undefined || !allowedShamelaIds.has(sid)) return false;
      }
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
  }, [activeRumpunObj, books, catIdToShamelaId, query, selectedCategory]);

  // Silent automatic federated lookup via TanStack Query when typing >= 2 chars
  const activeShamelaCatId =
    selectedCategory !== 'ALL' ? catIdToShamelaId.get(selectedCategory) : undefined;

  const { data: liveDiscovery, isFetching: isSearchingRemote } = useQuery({
    queryKey: ['maktabah-discover', debouncedQuery, activeShamelaCatId ?? 'all'],
    enabled: debouncedQuery.length >= 2,
    staleTime: 5 * 60 * 1000,
    queryFn: async ({ signal }) => {
      const qs = new URLSearchParams({ q: debouncedQuery });
      if (activeShamelaCatId) qs.set('categoryId', String(activeShamelaCatId));
      const res = await fetch(`/api/maktabah/discover?${qs.toString()}`, { signal });
      if (!res.ok) return null;
      return (await res.json()) as { items: UnifiedDiscoveryItem[] };
    },
  });

  // Unified native shelf: seamlessly merges local + silent remote results with zero "Arsip" label!
  const unifiedShelf: UnifiedDiscoveryItem[] = useMemo(() => {
    if (debouncedQuery.length >= 2 && liveDiscovery?.items && liveDiscovery.items.length > 0) {
      return liveDiscovery.items;
    }
    return filteredLocal.map((b) => ({
      key: `local-${b.slug}`,
      source: 'local' as const,
      slug: b.slug,
      shamelaBookId: b.shamelaBookId,
      turathBookId: b.turathBookId,
      shamelaCategoryId: catIdToShamelaId.get(b.categoryId) ?? null,
      categoryNameId: b.categoryNameId,
      coverTheme: b.coverTheme,
      titleAr: b.titleAr,
      titleLatin: b.titleLatin,
      authorNameAr: b.authorNameAr,
      authorNameLatin: b.authorNameLatin,
      totalPages: b.totalPages,
    }));
  }, [catIdToShamelaId, debouncedQuery.length, filteredLocal, liveDiscovery]);

  const paginatedShelf = unifiedShelf.slice(0, visibleCount);
  const hasMore = visibleCount < unifiedShelf.length;

  async function handleOpenBook(item: UnifiedDiscoveryItem): Promise<void> {
    if (item.slug) {
      router.push(`/kitab/${item.slug}`);
      return;
    }
    setOpeningKey(item.key);
    setOpenError(null);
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
        setOpenError(json.error ?? 'Kitab sedang disiapkan, silakan coba beberapa saat lagi.');
        return;
      }
      router.push(`/kitab/${json.slug}`);
    } catch {
      setOpenError('Gagal membuka kitab. Periksa koneksi server.');
    } finally {
      setOpeningKey(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Live Auto-Search + 7 Rumpun Utama + 40 Disiplin Ilmu */}
      <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-xl">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder="Ketik judul kitab, pengarang, atau kata kunci Arab — hasil tampil otomatis…"
              className="h-11 w-full rounded-full border border-parchment-300 bg-white pr-10 pl-10 text-xs outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-900/10"
            />
            {isSearchingRemote ? (
              <Loader2 className="absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 animate-spin text-emerald-800" />
            ) : null}
          </div>

          <span className="text-xs font-medium text-ink-500">
            <strong className="text-emerald-950">{unifiedShelf.length}</strong> kitab ·{' '}
            <strong>{MAKTABAH_RUMPUN.length}</strong> rumpun ·{' '}
            <strong>{categories.length}</strong> disiplin ilmu
          </span>
        </div>

        {openError ? (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{openError}</p>
        ) : null}

        {/* 7 Rumpun Utama Tabs */}
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-parchment-200 pt-4">
          <button
            type="button"
            onClick={() => {
              setSelectedRumpun('ALL');
              setSelectedCategory('ALL');
              setVisibleCount(PAGE_SIZE);
            }}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              selectedRumpun === 'ALL'
                ? 'bg-emerald-900 text-parchment-50 shadow-xs'
                : 'border border-parchment-300 bg-white text-ink-700 hover:border-gold-400'
            }`}
          >
            Semua Rumpun
          </button>

          {MAKTABAH_RUMPUN.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                setSelectedRumpun(r.id);
                setSelectedCategory('ALL');
                setVisibleCount(PAGE_SIZE);
              }}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                selectedRumpun === r.id
                  ? 'bg-emerald-900 text-parchment-50 shadow-xs'
                  : 'border border-parchment-300 bg-white text-ink-700 hover:border-gold-400'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        {/* 40 Disiplin Ilmu Sub-Pills */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('ALL');
              setVisibleCount(PAGE_SIZE);
            }}
            className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
              selectedCategory === 'ALL'
                ? 'bg-gold-500 text-emerald-950'
                : 'bg-white text-ink-600 ring-1 ring-parchment-300 hover:ring-gold-400'
            }`}
          >
            Semua Kategori
          </button>

          {displayedCategories.map((cat) => {
            const cnt = countByCatId.get(cat.id) ?? 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.id);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                  selectedCategory === cat.id
                    ? 'bg-gold-500 font-semibold text-emerald-950'
                    : 'bg-white text-ink-700 ring-1 ring-parchment-300 hover:ring-gold-400'
                }`}
              >
                {cat.nameId}
                {cnt > 0 ? <span className="ml-1 opacity-65">({cnt})</span> : null}
              </button>
            );
          })}

          {rumpunCategories.length > 12 ? (
            <button
              type="button"
              onClick={() => setShowAllCats((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:underline"
            >
              {showAllCats ? (
                <>
                  Ringkas <ChevronUp className="h-3 w-3" />
                </>
              ) : (
                <>
                  +{rumpunCategories.length - 12} Kategori <ChevronDown className="h-3 w-3" />
                </>
              )}
            </button>
          ) : null}
        </div>
      </div>

      {/* Unified Native Bookshelf Grid */}
      {paginatedShelf.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-parchment-300 bg-white p-12 text-center text-sm text-ink-500">
          {isSearchingRemote
            ? 'Menelusuri koleksi kitab…'
            : 'Belum ada kitab pada kategori ini. Ketik judul kitab atau pengarang di kotak pencarian di atas.'}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {paginatedShelf.map((item) => {
              const isOpening = openingKey === item.key;
              const cardInner = (
                <>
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
                      <p className="mt-1 line-clamp-1 text-xs text-ink-500">
                        {item.authorNameLatin}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-parchment-200 pt-2.5 text-[11px] text-ink-500">
                      <span>{item.totalPages > 1 ? `${item.totalPages} hlm` : item.categoryNameId}</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                        {isOpening ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Membuka…
                          </>
                        ) : (
                          <>
                            <BookOpen className="h-3.5 w-3.5" />
                            Baca
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                </>
              );

              if (item.slug) {
                return (
                  <Link
                    key={item.key}
                    href={`/kitab/${item.slug}`}
                    className="group flex flex-col rounded-2xl border border-parchment-300 bg-white p-4 shadow-xs transition hover:border-gold-400"
                  >
                    {cardInner}
                  </Link>
                );
              }

              return (
                <button
                  key={item.key}
                  type="button"
                  disabled={isOpening}
                  onClick={() => void handleOpenBook(item)}
                  className="group flex flex-col rounded-2xl border border-parchment-300 bg-white p-4 text-left shadow-xs transition hover:border-gold-400 disabled:opacity-60"
                >
                  {cardInner}
                </button>
              );
            })}
          </div>

          {hasMore ? (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-emerald-900 bg-white px-6 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-900 hover:text-parchment-50"
              >
                Muat Lebih Banyak ({unifiedShelf.length - visibleCount} tersisa)
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
