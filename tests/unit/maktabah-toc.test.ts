import { describe, expect, it } from 'vitest';
import {
  assignTocParents,
  buildTocTree,
  countDescendants,
  filterTocTree,
  findActiveTocPath,
} from '@/lib/maktabah/toc-tree';

describe('Maktabah Hierarchical Collapsible Fihris Tree', () => {
  const flatHeadings = assignTocParents([
    { id: 'h1', titleAr: 'مقدمة', level: 1, pageNumber: 1, volumeNumber: 1 },
    { id: 'h2', titleAr: 'كتاب أحكام الطهارة', level: 1, pageNumber: 6, volumeNumber: 1 },
    { id: 'h3', titleAr: '• أنواع المياه', level: 2, pageNumber: 6, volumeNumber: 1 },
    { id: 'h4', titleAr: '• فروض الوضوء', level: 2, pageNumber: 13, volumeNumber: 1 },
    { id: 'h5', titleAr: '• مسألة النية', level: 3, pageNumber: 14, volumeNumber: 1 },
    { id: 'h6', titleAr: 'كتاب الصلاة', level: 1, pageNumber: 30, volumeNumber: 1 },
  ]);

  it('assigns parentId accurately and strips leading bullet symbols', () => {
    expect(flatHeadings[0]?.parentId).toBeNull();
    expect(flatHeadings[1]?.parentId).toBeNull();
    expect(flatHeadings[2]?.parentId).toBe('h2');
    expect(flatHeadings[2]?.titleAr).toBe('أنواع المياه');
    expect(flatHeadings[4]?.parentId).toBe('h4');
    expect(flatHeadings[5]?.parentId).toBeNull();
  });

  it('builds a nested collapsible tree with accurate descendant counts', () => {
    const tree = buildTocTree(flatHeadings);
    expect(tree).toHaveLength(3);
    expect(tree[1]?.children).toHaveLength(2);
    expect(countDescendants(tree[1]!)).toBe(3);
  });

  it('detects active TOC node and ancestor chain for auto-expand', () => {
    const tree = buildTocTree(flatHeadings);
    const active = findActiveTocPath(tree, 15);
    expect(active.activeId).toBe('h5');
    expect(active.ancestorIds).toEqual(['h2', 'h4']);
  });

  it('filters TOC tree diacritic-insensitively while preserving ancestor context', () => {
    const tree = buildTocTree(flatHeadings);
    const filtered = filterTocTree(tree, 'الوضوء');
    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.id).toBe('h2');
    expect(filtered[0]?.children).toHaveLength(1);
    expect(filtered[0]?.children[0]?.id).toBe('h4');
  });
});
