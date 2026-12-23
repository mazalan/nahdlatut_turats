'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { MAKTABAH_CATEGORIES, MAKTABAH_RUMPUN } from '@/lib/maktabah/categories';
import type { UnifiedDiscoveryItem } from '@/lib/maktabah/discovery';
import { hasDistinctLatinTitle, isArabicDominant } from '@/lib/maktabah/info-parser';
import type { CatalogBookCard, MaktabahCategorySummary } from '@/lib/maktabah/reader-service';
import { BookCover } from './BookCover';

export interface CatalogInitialData {
  source: 'database' | 'fallback';
  items: CatalogBookCard[];
  total: number;
  totalAll: number;
  page: number;
  limit: number;
  totalPages: number;
  categoryCounts: Record<string, number>;
}

interface MaktabahCatalogClientProps {
  categories: MaktabahCategorySummary[];
  initialData: CatalogInitialData;
}

const PAGE_SIZE = 24;

function BookCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col rounded-2xl border border-line bg-surface p-4 shadow-xs"
    >
      <div className="skeleton-shimmer aspect-[3/4.15] w-full rounded-r-xl rounded-l-[4px]" />
      <div className="mt-4 space-y-2.5">
        <div className="skeleton-shimmer ml-auto h-4 w-5/6 rounded" />
        <div className="skeleton-shimmer ml-auto h-4 w-3/5 rounded" />
        <div className="skeleton-shimmer ml-auto h-3 w-1/2 rounded" />
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-line pt-2.5">
        <div className="skeleton-shimmer h-3 w-16 rounded" />
        <div className="skeleton-shimmer h-3 w-12 rounded" />
      </div>
    </div>
  );
}

export function MaktabahCatalogClient({ categories, initialData }: MaktabahCatalogClientProps) {
  const router = useRouter();
  const shelfTopRef = useRef<HTMLDivElement | null>(null);

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedRumpun, setSelectedRumpun] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [page, setPage] = useState<number>(initialData.page);
  const [expandedRumpun, setExpandedRumpun] = useState<Record<string, boolean>>(() => ({
    fikih: true,
    quran: true,
    hadis: true,
  }));
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [openingKey, setOpeningKey] = useState<string | null>(null);
  const [openingBook, setOpeningBook] = useState<{
    titleAr: string;
    titleLatin: string;
    authorNameAr: string;
  } | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);

  // Clear floating book-open loader if user navigates back via browser bfcache.
  useEffect(() => {
    const onPageShow = () => {
      setOpeningKey(null);
      setOpeningBook(null);
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  // Restore ?page=&rumpun=&cat=&q= from URL on mount/refresh/back-nav so users NEVER lose their page!
  const urlReadyRef = useRef(false);
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const paramQ = sp.get('q')?.trim() ?? '';
    const paramRumpun = sp.get('rumpun')?.trim() || 'ALL';
    const paramCat = sp.get('cat')?.trim() || 'ALL';
    const paramPage = Math.max(1, Number(sp.get('page') ?? 1) || 1);

    const id = window.requestAnimationFrame(() => {
      if (paramQ) {
        setQuery(paramQ);
        setDebouncedQuery(paramQ);
      }
      if (paramRumpun !== 'ALL') setSelectedRumpun(paramRumpun);
      if (paramCat !== 'ALL') setSelectedCategory(paramCat);
      if (paramPage > 1) setPage(paramPage);
      urlReadyRef.current = true;
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  // Sync page & active filters cleanly to browser URL without reloading the page.
  useEffect(() => {
    if (!urlReadyRef.current) return;
    const sp = new URLSearchParams();
    if (page > 1) sp.set('page', String(page));
    if (selectedRumpun !== 'ALL') sp.set('rumpun', selectedRumpun);
    if (selectedCategory !== 'ALL') sp.set('cat', selectedCategory);
    if (debouncedQuery) sp.set('q', debouncedQuery);
    const qs = sp.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  }, [page, selectedRumpun, selectedCategory, debouncedQuery]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      const next = query.trim();
      setDebouncedQuery((prev) => {
        if (prev !== next && urlReadyRef.current) setPage(1);
        return next;
      });
    }, 280);
    return () => window.clearTimeout(id);
  }, [query]);

  const catIdToShamelaId = useMemo(
    () => new Map(MAKTABAH_CATEGORIES.map((c) => [c.id, c.shamelaCategoryId])),
    [],
  );

  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const isDefaultView =
    page === 1 &&
    selectedRumpun === 'ALL' &&
    selectedCategory === 'ALL' &&
    debouncedQuery.length === 0;

  const {
    data: catalogPage,
    isFetching: isFetchingCatalog,
    isPlaceholderData,
  } = useQuery({
    queryKey: ['maktabah-books', page, selectedRumpun, selectedCategory, debouncedQuery],
    initialData: isDefaultView ? initialData : undefined,
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
    queryFn: async ({ signal }) => {
      const qs = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
      });
      if (selectedRumpun !== 'ALL') qs.set('rumpun', selectedRumpun);
      if (selectedCategory !== 'ALL') qs.set('categoryId', selectedCategory);
      if (debouncedQuery.length > 0) qs.set('q', debouncedQuery);

      const res = await fetch(`/api/maktabah/books?${qs.toString()}`, { signal });
      if (!res.ok) throw new Error('Gagal memuat katalog kitab.');
      return (await res.json()) as CatalogInitialData;
    },
  });

  const activeCatalog = catalogPage ?? initialData;
  const categoryCounts = activeCatalog.categoryCounts;

  const rumpunGroups = useMemo(() => {
    return MAKTABAH_RUMPUN.map((r) => {
      const allowed = new Set<number>(r.categoryIds);
      const cats = categories.filter((c) => {
        const sid = catIdToShamelaId.get(c.id);
        return sid !== undefined && allowed.has(sid);
      });
      const total = cats.reduce((acc, c) => acc + (categoryCounts[c.id] ?? 0), 0);
      return { rumpun: r, cats, total };
    });
  }, [categories, catIdToShamelaId, categoryCounts]);

  const activeShamelaCatId =
    selectedCategory !== 'ALL' ? catIdToShamelaId.get(selectedCategory) : undefined;

  const { data: liveDiscovery, isFetching: isSearchingRemote } = useQuery({
    queryKey: ['maktabah-discover', debouncedQuery, activeShamelaCatId ?? 'all'],
    enabled: debouncedQuery.length >= 2 && page === 1,
    staleTime: 5 * 60 * 1000,
    queryFn: async ({ signal }) => {
      const qs = new URLSearchParams({ q: debouncedQuery });
      if (activeShamelaCatId) qs.set('categoryId', String(activeShamelaCatId));
      const res = await fetch(`/api/maktabah/discover?${qs.toString()}`, { signal });
      if (!res.ok) return null;
      return (await res.json()) as { items: UnifiedDiscoveryItem[] };
    },
  });

  const displayedItems: UnifiedDiscoveryItem[] = useMemo(() => {
    const localItems: UnifiedDiscoveryItem[] = activeCatalog.items.map((b) => ({
      key: `local-${b.slug}`,
      source: 'local',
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

    if (debouncedQuery.length < 2 || page !== 1 || !liveDiscovery?.items?.length) {
      return localItems;
    }

    const existingSlugs = new Set(localItems.map((i) => i.slug).filter(Boolean));
    const existingTurath = new Set(localItems.map((i) => i.turathBookId).filter(Boolean));
    const existingShamela = new Set(localItems.map((i) => i.shamelaBookId).filter(Boolean));

    const extraRemote = liveDiscovery.items.filter((item) => {
      if (item.slug && existingSlugs.has(item.slug)) return false;
      if (item.turathBookId && existingTurath.has(item.turathBookId)) return false;
      if (item.shamelaBookId && existingShamela.has(item.shamelaBookId)) return false;
      return item.source === 'archive';
    });

    return [...localItems, ...extraRemote].slice(0, PAGE_SIZE + 8);
  }, [activeCatalog.items, catIdToShamelaId, debouncedQuery.length, liveDiscovery, page]);

  const activeRumpunLabel =
    selectedRumpun !== 'ALL'
      ? (MAKTABAH_RUMPUN.find((r) => r.id === selectedRumpun)?.label ?? null)
      : null;
  const activeCatLabel =
    selectedCategory !== 'ALL' ? (catById.get(selectedCategory)?.nameId ?? null) : null;

  const showTopProgress = isFetchingCatalog || isSearchingRemote || openingKey !== null;
  const showSkeletonGrid = isFetchingCatalog && (isPlaceholderData || !catalogPage);

  function scrollToShelfTop(): void {
    shelfTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleSelectAll(): void {
    setSelectedRumpun('ALL');
    setSelectedCategory('ALL');
    setPage(1);
    setMobileFilterOpen(false);
    scrollToShelfTop();
  }

  function handleToggleRumpun(rumpunId: string): void {
    setExpandedRumpun((prev) => ({ ...prev, [rumpunId]: !prev[rumpunId] }));
  }

  function handleSelectRumpun(rumpunId: string): void {
    setSelectedRumpun(rumpunId);
    setSelectedCategory('ALL');
    setExpandedRumpun((prev) => ({ ...prev, [rumpunId]: true }));
    setPage(1);
    setMobileFilterOpen(false);
    scrollToShelfTop();
  }

  function handleSelectCategory(rumpunId: string, catId: string): void {
    setSelectedRumpun(rumpunId);
    setSelectedCategory(catId);
    setExpandedRumpun((prev) => ({ ...prev, [rumpunId]: true }));
    setPage(1);
    setMobileFilterOpen(false);
    scrollToShelfTop();
  }

  function handlePageChange(nextPage: number): void {
    const safe = Math.max(1, Math.min(activeCatalog.totalPages, nextPage));
    if (safe === page) return;
    setPage(safe);
    scrollToShelfTop();
  }

  async function handleOpenRemoteBook(item: UnifiedDiscoveryItem): Promise<void> {
    setOpeningBook({
      titleAr: item.titleAr,
      titleLatin: item.titleLatin,
      authorNameAr: item.authorNameAr,
    });
    if (item.slug) {
      setOpeningKey(item.key);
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
        setOpeningKey(null);
        setOpeningBook(null);
        return;
      }
      router.push(`/kitab/${json.slug}`);
    } catch {
      setOpenError('Gagal membuka kitab. Periksa koneksi server.');
      setOpeningKey(null);
      setOpeningBook(null);
    }
  }

  const pageNumbers = useMemo(() => {
    const total = activeCatalog.totalPages;
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const start = Math.max(1, page - 2);
    const end = Math.min(total, start + 4);
    const adjustedStart = Math.max(1, end - 4);
    const nums: number[] = [];
    for (let i = adjustedStart; i <= end; i++) nums.push(i);
    return nums;
  }, [activeCatalog.totalPages, page]);

  const categoryAccordionContent = (
    <nav aria-label="Kategori Disiplin Ilmu" className="space-y-1.5">
      <button
        type="button"
        onClick={handleSelectAll}
        className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition ${
          selectedRumpun === 'ALL' && selectedCategory === 'ALL'
            ? 'bg-brand text-brand-fg shadow-xs'
            : 'bg-surface-elevated text-fg hover:bg-brand-soft'
        }`}
      >
        <span>Semua Rumpun &amp; Kategori</span>
        <span
          className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold tabular-nums ${
            selectedRumpun === 'ALL' && selectedCategory === 'ALL'
              ? 'bg-black/15 text-brand-fg dark:bg-black/25'
              : 'bg-surface text-fg-secondary'
          }`}
        >
          {activeCatalog.totalAll.toLocaleString('id-ID')}
        </span>
      </button>

      {rumpunGroups.map(({ rumpun, cats, total }) => {
        const isOpen = Boolean(expandedRumpun[rumpun.id]) || selectedRumpun === rumpun.id;
        const isRumpunSelected = selectedRumpun === rumpun.id && selectedCategory === 'ALL';

        return (
          <div
            key={rumpun.id}
            className="overflow-hidden rounded-xl border border-line bg-surface-soft"
          >
            <div className="flex items-stretch">
              <button
                type="button"
                onClick={() => handleSelectRumpun(rumpun.id)}
                className={`flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 px-3 py-2.5 text-left transition ${
                  isRumpunSelected
                    ? 'bg-brand text-brand-fg'
                    : 'text-fg hover:bg-surface-elevated'
                }`}
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold">{rumpun.label}</div>
                  <div
                    lang="ar"
                    dir="rtl"
                    className={`font-arab truncate text-[11px] leading-snug ${
                      isRumpunSelected ? 'text-brand-fg/90' : 'text-fg-muted'
                    }`}
                  >
                    {rumpun.labelAr}
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                    isRumpunSelected
                      ? 'bg-black/15 text-brand-fg dark:bg-black/25'
                      : 'bg-surface-elevated text-fg-secondary'
                  }`}
                >
                  {total.toLocaleString('id-ID')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleToggleRumpun(rumpun.id)}
                aria-expanded={isOpen}
                aria-label={`${isOpen ? 'Tutup' : 'Buka'} kategori ${rumpun.label}`}
                className={`flex w-9 shrink-0 cursor-pointer items-center justify-center border-l transition ${
                  isRumpunSelected
                    ? 'border-black/15 bg-brand text-brand-fg hover:bg-brand-hover'
                    : 'border-line text-fg-muted hover:bg-surface-elevated hover:text-fg'
                }`}
              >
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>

            {isOpen ? (
              <ul className="space-y-0.5 border-t border-line bg-surface p-1.5">
                {cats.map((cat) => {
                  const cnt = categoryCounts[cat.id] ?? 0;
                  const active = selectedCategory === cat.id;
                  return (
                    <li key={cat.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectCategory(rumpun.id, cat.id)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[11.5px] transition ${
                          active
                            ? 'bg-gold-500 font-semibold text-emerald-950 shadow-xs'
                            : 'text-fg-secondary hover:bg-surface-elevated hover:text-fg'
                        }`}
                      >
                        <span className="truncate">{cat.nameId}</span>
                        <span
                          className={`shrink-0 rounded-full px-1.5 text-[10px] tabular-nums ${
                            active
                              ? 'bg-emerald-950/15 font-semibold text-emerald-950'
                              : cnt > 0
                                ? 'text-fg-muted'
                                : 'text-fg-muted/45'
                          }`}
                        >
                          {cnt}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        );
      })}
    </nav>
  );

  return (
    <div ref={shelfTopRef} className="relative scroll-mt-20">
      {showTopProgress ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] overflow-hidden bg-gold-500/20"
        >
          <div className="animate-progress-indeterminate h-full w-full bg-gradient-to-r from-brand via-accent-gold to-brand" />
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[276px_minmax(0,1fr)] lg:gap-7">
        {/* Desktop Sticky Category Accordion Sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 max-h-[calc(100dvh-7.5rem)] overflow-y-auto rounded-2xl border border-line bg-surface p-3.5 shadow-xs">
            <div className="mb-3 flex items-center justify-between px-1">
              <h2 className="font-serif text-base font-semibold text-fg">Klasifikasi Ilmu</h2>
              <span className="text-[10.5px] font-medium text-fg-muted">
                {MAKTABAH_RUMPUN.length} rumpun · {categories.length}
              </span>
            </div>
            {categoryAccordionContent}
          </div>
        </aside>

        {/* Main Shelf Column */}
        <div className="min-w-0 space-y-5">
          {/* Search + Mobile Filter Trigger + Active Filter Summary */}
          <div className="rounded-2xl border border-line bg-surface p-4 shadow-xs sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 items-center gap-2">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-fg-muted" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cari judul kitab, pengarang, atau kata Arab…"
                    className="h-11 w-full rounded-full border border-line bg-surface-soft pr-10 pl-10 text-sm text-fg placeholder:text-fg-muted outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20 sm:text-xs"
                  />
                  {isSearchingRemote || isFetchingCatalog ? (
                    <Loader2 className="absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 animate-spin text-brand" />
                  ) : null}
                </div>

                {/* Mobile/Tablet Category Drawer Trigger */}
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(true)}
                  className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface-soft px-3.5 text-xs font-semibold text-fg shadow-xs transition hover:border-accent-gold lg:hidden"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-brand" />
                  <span className="hidden min-[400px]:inline">Kategori</span>
                  <span className="rounded-full bg-brand-soft px-1.5 py-0.5 text-[10px] font-bold text-brand tabular-nums">
                    {categories.length}
                  </span>
                </button>
              </div>

              <p className="shrink-0 text-xs font-medium text-fg-muted">
                <strong className="text-fg tabular-nums">
                  {activeCatalog.total.toLocaleString('id-ID')}
                </strong>{' '}
                kitab · <strong className="text-fg">{MAKTABAH_RUMPUN.length}</strong> rumpun ·{' '}
                <strong className="text-fg">{categories.length}</strong> disiplin ilmu
              </p>
            </div>

            {activeRumpunLabel || activeCatLabel || debouncedQuery ? (
              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                <span className="text-[11px] text-fg-muted">Filter aktif:</span>
                {activeRumpunLabel ? (
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand"
                  >
                    {activeRumpunLabel}
                    <X className="h-3 w-3" />
                  </button>
                ) : null}
                {activeCatLabel ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('ALL');
                      setPage(1);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-accent-gold-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent-gold"
                  >
                    {activeCatLabel}
                    <X className="h-3 w-3" />
                  </button>
                ) : null}
                {debouncedQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setDebouncedQuery('');
                      setPage(1);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-line bg-surface-soft px-2.5 py-0.5 text-[11px] font-medium text-fg"
                  >
                    “{debouncedQuery}”
                    <X className="h-3 w-3" />
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setDebouncedQuery('');
                    handleSelectAll();
                  }}
                  className="ml-auto cursor-pointer text-[11px] font-semibold text-brand hover:underline"
                >
                  Reset Filter
                </button>
              </div>
            ) : null}

            {openError ? (
              <p className="mt-3 rounded-lg border border-amber-300/60 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
                {openError}
              </p>
            ) : null}
          </div>

          {/* Book Grid / Shimmer Skeletons / Empty State */}
          {showSkeletonGrid ? (
            <div
              aria-label="Memuat daftar kitab"
              className="grid grid-cols-2 gap-3.5 sm:gap-5 xl:grid-cols-3 2xl:grid-cols-4"
            >
              {Array.from({ length: 8 }, (_, idx) => (
                <BookCardSkeleton key={idx} />
              ))}
            </div>
          ) : displayedItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-surface p-12 text-center">
              <BookOpen className="mx-auto mb-3 h-10 w-10 text-fg-muted opacity-45" />
              <p className="text-sm font-medium text-fg">
                {isSearchingRemote
                  ? 'Menelusuri koleksi kitab klasik…'
                  : 'Belum ada kitab pada filter ini.'}
              </p>
              <p className="mt-1 text-xs text-fg-muted">
                Coba pilih rumpun lain atau ketik judul kitab/nama pengarang di kotak pencarian.
              </p>
            </div>
          ) : (
            <>
              <div
                className={`grid grid-cols-2 gap-3.5 transition-opacity duration-200 sm:gap-5 xl:grid-cols-3 2xl:grid-cols-4 ${
                  isFetchingCatalog && isPlaceholderData ? 'opacity-65' : 'opacity-100'
                }`}
              >
                {displayedItems.map((item) => {
                  const isOpening = openingKey === item.key;
                  const titleIsArabic = isArabicDominant(item.titleAr);
                  const showLatinSub = hasDistinctLatinTitle(item.titleAr, item.titleLatin);
                  const authorText = isArabicDominant(item.authorNameAr)
                    ? item.authorNameAr
                    : item.authorNameLatin;
                  const authorIsArabic = isArabicDominant(authorText);

                  const cardInner = (
                    <>
                      <BookCover
                        titleAr={item.titleAr}
                        titleLatin={item.titleLatin}
                        authorNameAr={item.authorNameAr}
                        authorNameLatin={item.authorNameLatin}
                        categoryLabel={item.categoryNameId}
                        theme={item.coverTheme}
                      />

                      <div className="mt-3 flex flex-1 flex-col justify-between sm:mt-4">
                        <div>
                          <h2
                            lang={titleIsArabic ? 'ar' : undefined}
                            dir={titleIsArabic ? 'rtl' : undefined}
                            className={`line-clamp-2 font-semibold text-fg transition group-hover:text-brand ${
                              titleIsArabic
                                ? 'font-arab text-right text-[16px] leading-[1.6] sm:text-[19px] sm:leading-[1.65]'
                                : 'font-serif text-left text-[15px] leading-snug sm:text-[17px]'
                            }`}
                          >
                            {item.titleAr}
                          </h2>

                          {showLatinSub ? (
                            <p className="font-serif mt-0.5 line-clamp-1 text-left text-[11px] text-fg-muted sm:text-xs">
                              {item.titleLatin}
                            </p>
                          ) : null}

                          <div
                            className={`mt-2 flex ${authorIsArabic ? 'justify-end' : 'justify-start'}`}
                          >
                            <span
                              lang={authorIsArabic ? 'ar' : undefined}
                              dir={authorIsArabic ? 'rtl' : undefined}
                              className={`inline-flex max-w-full items-center truncate rounded-full border border-line bg-surface-soft px-2.5 py-0.5 font-medium text-fg-secondary ${
                                authorIsArabic
                                  ? 'font-arab text-[12.5px] leading-[1.45] sm:text-[13.5px]'
                                  : 'text-[11px] sm:text-[12px]'
                              }`}
                            >
                              {authorText}
                            </span>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-[10.5px] text-fg-muted sm:text-[11.5px]">
                          <span className="truncate pr-1.5">
                            {item.totalPages > 1
                              ? `${item.totalPages.toLocaleString('id-ID')} hlm`
                              : item.categoryNameId}
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-brand">
                            {isOpening ? (
                              <>
                                <Loader2 className="h-3 w-3 animate-spin sm:h-3.5 sm:w-3.5" />
                                <span className="hidden sm:inline">Membuka…</span>
                              </>
                            ) : (
                              <>
                                <BookOpen className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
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
                        onClick={() => {
                          setOpeningKey(item.key);
                          setOpeningBook({
                            titleAr: item.titleAr,
                            titleLatin: item.titleLatin,
                            authorNameAr: item.authorNameAr,
                          });
                        }}
                        className="group flex flex-col rounded-2xl border border-line bg-surface p-3 shadow-xs transition hover:border-line-strong hover:shadow-md sm:p-4"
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
                      onClick={() => void handleOpenRemoteBook(item)}
                      className="group flex cursor-pointer flex-col rounded-2xl border border-line bg-surface p-3 text-left shadow-xs transition hover:border-line-strong hover:shadow-md disabled:opacity-60 sm:p-4"
                    >
                      {cardInner}
                    </button>
                  );
                })}
              </div>

              {/* Server-Side Pagination Controls */}
              {activeCatalog.totalPages > 1 ? (
                <nav
                  aria-label="Navigasi halaman katalog"
                  className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-xs sm:flex-row"
                >
                  <span className="text-fg-muted">
                    Halaman <strong className="text-fg tabular-nums">{page}</strong> dari{' '}
                    <strong className="text-fg tabular-nums">{activeCatalog.totalPages}</strong> (
                    {activeCatalog.total.toLocaleString('id-ID')} kitab)
                  </span>

                  <div className="flex flex-wrap items-center justify-center gap-1">
                    <button
                      type="button"
                      disabled={page <= 1 || isFetchingCatalog}
                      onClick={() => handlePageChange(page - 1)}
                      className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface-soft px-2.5 font-semibold text-fg transition hover:border-accent-gold disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Sebelumnya</span>
                    </button>

                    {pageNumbers.map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => handlePageChange(n)}
                        aria-current={n === page ? 'page' : undefined}
                        className={`inline-flex h-9 min-w-9 cursor-pointer items-center justify-center rounded-lg px-2 font-semibold tabular-nums transition ${
                          n === page
                            ? 'bg-brand text-brand-fg shadow-xs'
                            : 'border border-line bg-surface-soft text-fg-secondary hover:border-accent-gold hover:text-fg'
                        }`}
                      >
                        {n}
                      </button>
                    ))}

                    <button
                      type="button"
                      disabled={page >= activeCatalog.totalPages || isFetchingCatalog}
                      onClick={() => handlePageChange(page + 1)}
                      className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface-soft px-2.5 font-semibold text-fg transition hover:border-accent-gold disabled:opacity-40"
                    >
                      <span className="hidden sm:inline">Berikutnya</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </nav>
              ) : null}
            </>
          )}
        </div>
      </div>

      {/* Premium Floating Book-Opening Spinner Overlay */}
      {openingBook ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-emerald-950/35 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-xs rounded-3xl border border-gold-400/35 bg-surface/95 p-6 text-center shadow-2xl ring-1 ring-black/5">
            <div className="relative mx-auto mb-4 flex h-16 w-16 items-center justify-center">
              <span className="absolute inset-0 rounded-full border-2 border-line" />
              <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-brand border-r-accent-gold" />
              <span className="absolute inset-2 animate-spin rounded-full border border-transparent border-b-accent-gold/70 [animation-direction:reverse] [animation-duration:1.8s]" />
              <BookOpen className="h-6 w-6 text-brand" />
            </div>
            <p className="text-[10.5px] font-semibold tracking-[0.18em] text-accent-gold uppercase">
              Membuka Kitab
            </p>
            <p
              lang={isArabicDominant(openingBook.titleAr) ? 'ar' : undefined}
              dir={isArabicDominant(openingBook.titleAr) ? 'rtl' : undefined}
              className="font-arab mt-1.5 line-clamp-2 text-lg font-bold text-fg"
            >
              {openingBook.titleAr}
            </p>
            {openingBook.authorNameAr ? (
              <p lang="ar" dir="rtl" className="font-arab mt-0.5 line-clamp-1 text-xs text-fg-muted">
                {openingBook.authorNameAr}
              </p>
            ) : null}
            <p className="mt-3 text-[11px] text-fg-secondary">
              Menyiapkan halaman &amp; Fihris…
            </p>
          </div>
        </div>
      ) : null}

      {/* Mobile / Tablet Bottom-Sheet Category Filter */}
      {mobileFilterOpen ? (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileFilterOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Filter Kategori Kitab"
            className="absolute inset-x-0 bottom-0 flex max-h-[84dvh] flex-col rounded-t-3xl border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] text-fg shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mt-2.5 h-1.5 w-12 rounded-full bg-line" />
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <div>
                <h2 className="font-serif text-lg font-semibold text-fg">Klasifikasi Ilmu</h2>
                <p className="text-[11px] text-fg-muted">
                  {MAKTABAH_RUMPUN.length} rumpun · {categories.length} disiplin ilmu
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                aria-label="Tutup filter kategori"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-line bg-surface-soft text-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">{categoryAccordionContent}</div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
