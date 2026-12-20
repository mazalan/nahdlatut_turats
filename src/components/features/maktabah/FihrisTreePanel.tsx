'use client';

import { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  Info,
  Search,
  X,
} from 'lucide-react';
import { toArabicIndicNumber } from '@/lib/maktabah/parser';
import {
  buildTocTree,
  countDescendants,
  filterTocTree,
  findActiveTocPath,
  type FlatTocItem,
  type TocTreeNode,
} from '@/lib/maktabah/toc-tree';

interface FihrisPalette {
  paper: string;
  paperText: string;
  paperMuted: string;
  dockBg: string;
  dockBorder: string;
}

interface FihrisTreePanelProps {
  toc: readonly FlatTocItem[];
  cursor: number;
  currentContentPageNum: number;
  palette: FihrisPalette;
  onJumpCover: () => void;
  onJumpInfo: () => void;
  onJumpPage: (pageNumber: number) => void;
  onClose: () => void;
}

export function FihrisTreePanel({
  toc,
  cursor,
  currentContentPageNum,
  palette,
  onJumpCover,
  onJumpInfo,
  onJumpPage,
  onClose,
}: FihrisTreePanelProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const fullTree = useMemo(() => buildTocTree(toc), [toc]);
  const allParentIds = useMemo(() => {
    const ids: string[] = [];
    const walk = (nodes: readonly TocTreeNode[]): void => {
      for (const n of nodes) {
        if (n.children.length > 0) {
          ids.push(n.id);
          walk(n.children);
        }
      }
    };
    walk(fullTree);
    return ids;
  }, [fullTree]);

  const activePath = useMemo(
    () =>
      cursor >= 2
        ? findActiveTocPath(fullTree, currentContentPageNum)
        : { activeId: null, ancestorIds: [] },
    [cursor, currentContentPageNum, fullTree],
  );

  // Track user's explicit expand/collapse overrides; default expands first root & active ancestors.
  const [expandedSet, setExpandedSet] = useState<Set<string>>(() => {
    const init = new Set<string>();
    if (fullTree[0]?.id) init.add(fullTree[0].id);
    return init;
  });

  const isSearching = searchQuery.trim().length > 0;
  const visibleTree = useMemo(
    () => (isSearching ? filterTocTree(fullTree, searchQuery) : fullTree),
    [fullTree, isSearching, searchQuery],
  );

  const isNodeExpanded = (id: string): boolean => {
    if (isSearching) return true;
    return expandedSet.has(id) || activePath.ancestorIds.includes(id);
  };

  function toggleNode(id: string): void {
    setExpandedSet((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function expandAll(): void {
    setExpandedSet(new Set(allParentIds));
  }

  function collapseAll(): void {
    setExpandedSet(new Set());
  }

  const allExpanded = allParentIds.length > 0 && expandedSet.size >= allParentIds.length;

  function renderNodes(nodes: readonly TocTreeNode[], depth = 0): React.ReactNode {
    return nodes.map((node) => {
      const hasChildren = node.children.length > 0;
      const expanded = hasChildren && isNodeExpanded(node.id);
      const isActive = cursor >= 2 && activePath.activeId === node.id;
      const isRoot = depth === 0;
      const subCount = hasChildren ? countDescendants(node) : 0;

      return (
        <div key={node.id} className={depth > 0 ? 'mt-1' : 'mt-1.5'}>
          <div
            dir="rtl"
            className={`group flex items-center gap-1.5 rounded-lg border transition ${
              isActive
                ? 'border-gold-500 bg-gold-soft/80 text-emerald-950 shadow-xs'
                : isRoot
                  ? `${palette.dockBorder} ${palette.paper} hover:border-gold-500`
                  : `border-transparent hover:border-gold-400/60 hover:bg-black/[0.03]`
            }`}
          >
            {hasChildren ? (
              <button
                type="button"
                onClick={() => toggleNode(node.id)}
                aria-label={expanded ? 'Lipat sub-bab' : 'Buka sub-bab'}
                aria-expanded={expanded}
                className="inline-flex h-8 w-7 shrink-0 items-center justify-center rounded-r-lg opacity-70 transition hover:opacity-100"
              >
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    expanded ? 'rotate-0' : 'rotate-90'
                  }`}
                />
              </button>
            ) : (
              <span className="inline-flex h-7 w-4 shrink-0 items-center justify-center">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isActive ? 'bg-emerald-900' : 'bg-gold-500/70'
                  }`}
                />
              </span>
            )}

            <button
              type="button"
              onClick={() => onJumpPage(node.pageNumber)}
              className="flex min-w-0 flex-1 items-baseline justify-between gap-2 py-2 pl-2.5 text-right"
            >
              <span
                lang="ar"
                className={`font-arab leading-snug ${
                  isRoot ? 'text-[14.5px] font-bold' : 'text-[13.5px] font-medium'
                }`}
              >
                {node.titleAr}
              </span>

              <span className="flex shrink-0 items-center gap-1.5">
                {hasChildren ? (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-sans text-[9.5px] font-semibold ${
                      isActive
                        ? 'bg-emerald-900/15 text-emerald-950'
                        : 'bg-black/5 text-current opacity-65'
                    }`}
                  >
                    {subCount}
                  </span>
                ) : null}
                <span className={`font-arab text-[11.5px] ${palette.paperMuted}`}>
                  ص {toArabicIndicNumber(node.pageNumber)}
                </span>
              </span>
            </button>
          </div>

          {/* Smooth CSS Grid Accordion for Nested Sub-Bab */}
          {hasChildren ? (
            <div
              className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
              }`}
            >
              <div className="overflow-hidden">
                <div
                  dir="rtl"
                  className={`mr-3.5 border-r pr-2.5 pt-0.5 pb-1 ${palette.dockBorder}`}
                >
                  {renderNodes(node.children, depth + 1)}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      );
    });
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Header */}
      <div className={`flex shrink-0 items-center justify-between border-b px-4 py-3 ${palette.dockBorder}`}>
        <div>
          <h2 className="font-arab text-lg font-bold leading-none" lang="ar" dir="rtl">
            فهرس الكتاب
          </h2>
          <p className={`mt-1 text-[10.5px] ${palette.paperMuted}`}>
            {toc.length} bab &amp; pasal terstruktur
          </p>
        </div>

        <div className="flex items-center gap-1">
          {allParentIds.length > 0 ? (
            <button
              type="button"
              onClick={allExpanded ? collapseAll : expandAll}
              title={allExpanded ? 'Tutup semua sub-bab' : 'Buka semua sub-bab'}
              aria-label={allExpanded ? 'Tutup semua sub-bab' : 'Buka semua sub-bab'}
              className="rounded-md p-1.5 opacity-75 transition hover:bg-black/10 hover:opacity-100 active:scale-95"
            >
              {allExpanded ? (
                <ChevronsDownUp className="h-4 w-4" />
              ) : (
                <ChevronsUpDown className="h-4 w-4" />
              )}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 opacity-75 transition hover:bg-black/10 hover:opacity-100 active:scale-95"
            aria-label="Tutup daftar isi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Live Search Inside Fihris */}
      <div className={`shrink-0 border-b px-3 py-2.5 ${palette.dockBorder}`}>
        <div className="relative">
          <Search className={`pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 ${palette.paperMuted}`} />
          <input
            type="search"
            dir="rtl"
            lang="ar"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث في الفهرس…"
            className={`font-arab h-8 w-full rounded-lg border pr-3 pl-8 text-right text-xs outline-none focus:border-emerald-700 ${palette.paper} ${palette.dockBorder}`}
          />
        </div>
      </div>

      {/* Scrollable Tree */}
      <div className="flex-1 overflow-y-auto px-3 py-2.5">
        {!isSearching ? (
          <div className="mb-2.5 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onJumpCover}
              className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition active:scale-95 ${
                cursor === 0
                  ? 'border-emerald-800 bg-emerald-900 text-parchment-50'
                  : `${palette.dockBorder} ${palette.paper} hover:border-gold-500`
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" />
              <span>Sampul</span>
            </button>
            <button
              type="button"
              onClick={onJumpInfo}
              className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition active:scale-95 ${
                cursor === 1
                  ? 'border-emerald-800 bg-emerald-900 text-parchment-50'
                  : `${palette.dockBorder} ${palette.paper} hover:border-gold-500`
              }`}
            >
              <Info className="h-3.5 w-3.5 shrink-0" />
              <span>Info Kitab</span>
            </button>
          </div>
        ) : null}

        {visibleTree.length === 0 ? (
          <p className={`py-8 text-center text-xs ${palette.paperMuted}`}>
            Tidak ada bab yang cocok dengan pencarian.
          </p>
        ) : (
          <nav aria-label="Daftar Isi Kitab" className="pb-4">
            {renderNodes(visibleTree, 0)}
          </nav>
        )}
      </div>
    </div>
  );
}
