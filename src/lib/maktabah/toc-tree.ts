import { normalizeArabicSearch } from '@/lib/arabic';

export interface FlatTocItem {
  id: string;
  parentId: string | null;
  level: number;
  titleAr: string;
  volumeNumber: number;
  pageNumber: number;
}

export interface TocTreeNode extends FlatTocItem {
  children: TocTreeNode[];
}

export interface RawHeadingInput {
  id: string;
  titleAr: string;
  level: number;
  pageNumber: number;
  volumeNumber: number;
}

/**
 * Derives clean `parentId` links from a flat ordered heading array (such as Turath.io
 * `indexes.headings` where `level: 1` = Kitab/Bab utama, `level: 2` = Fasal/Sub-bab, etc.).
 */
export function assignTocParents(items: readonly RawHeadingInput[]): FlatTocItem[] {
  const stack: { id: string; level: number }[] = [];
  const result: FlatTocItem[] = [];

  for (const raw of items) {
    const cleanTitle = raw.titleAr.replace(/^[•\-–—·\s]+/, '').trim() || raw.titleAr.trim();
    const level = Math.max(1, Math.min(6, Math.floor(raw.level || 1)));

    while (stack.length > 0 && (stack[stack.length - 1]?.level ?? 0) >= level) {
      stack.pop();
    }

    const parentId = stack[stack.length - 1]?.id ?? null;
    result.push({
      id: raw.id,
      parentId,
      level,
      titleAr: cleanTitle,
      volumeNumber: raw.volumeNumber,
      pageNumber: raw.pageNumber,
    });
    stack.push({ id: raw.id, level });
  }

  return result;
}

/**
 * Builds a nested collapsible tree from flat TOC items.
 * Falls back to level-based nesting if `parentId` is missing on legacy rows.
 */
export function buildTocTree(items: readonly FlatTocItem[]): TocTreeNode[] {
  if (items.length === 0) return [];

  const hasAnyParent = items.some((i) => i.parentId !== null);
  const normalized = hasAnyParent
    ? items
    : assignTocParents(
        items.map((i) => ({
          id: i.id,
          titleAr: i.titleAr,
          level: i.level,
          pageNumber: i.pageNumber,
          volumeNumber: i.volumeNumber,
        })),
      );

  const nodeMap = new Map<string, TocTreeNode>();
  for (const item of normalized) {
    nodeMap.set(item.id, { ...item, children: [] });
  }

  const roots: TocTreeNode[] = [];
  for (const item of normalized) {
    const node = nodeMap.get(item.id);
    if (!node) continue;
    if (item.parentId && nodeMap.has(item.parentId)) {
      nodeMap.get(item.parentId)?.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

/**
 * Finds the active TOC node ID (the last heading whose `pageNumber <= currentPage`)
 * plus all ancestor IDs so the Fihris auto-expands the current chapter cleanly.
 */
export function findActiveTocPath(
  roots: readonly TocTreeNode[],
  currentPage: number,
): { activeId: string | null; ancestorIds: string[] } {
  let bestId: string | null = null;
  let bestAncestors: string[] = [];
  let bestPage = -1;

  function dfs(nodes: readonly TocTreeNode[], ancestors: string[]): void {
    for (const node of nodes) {
      if (node.pageNumber <= currentPage && node.pageNumber >= bestPage) {
        bestPage = node.pageNumber;
        bestId = node.id;
        bestAncestors = ancestors;
      }
      if (node.children.length > 0) {
        dfs(node.children, [...ancestors, node.id]);
      }
    }
  }

  dfs(roots, []);
  return { activeId: bestId, ancestorIds: bestAncestors };
}

/**
 * Filters a TOC tree by Arabic/Latin search query (diacritic-insensitive),
 * keeping matching nodes and their ancestor chains intact.
 */
export function filterTocTree(roots: readonly TocTreeNode[], query: string): TocTreeNode[] {
  const qNorm = normalizeArabicSearch(query);
  const qLower = query.trim().toLowerCase();
  if (!qNorm && !qLower) return [...roots];

  function walk(nodes: readonly TocTreeNode[]): TocTreeNode[] {
    const out: TocTreeNode[] = [];
    for (const node of nodes) {
      const filteredChildren = walk(node.children);
      const matchesSelf =
        (qNorm.length > 0 && normalizeArabicSearch(node.titleAr).includes(qNorm)) ||
        (qLower.length > 0 && node.titleAr.toLowerCase().includes(qLower));

      if (matchesSelf || filteredChildren.length > 0) {
        out.push({
          ...node,
          children: matchesSelf && filteredChildren.length === 0 ? node.children : filteredChildren,
        });
      }
    }
    return out;
  }

  return walk(roots);
}

export function countDescendants(node: TocTreeNode): number {
  let total = node.children.length;
  for (const child of node.children) {
    total += countDescendants(child);
  }
  return total;
}
