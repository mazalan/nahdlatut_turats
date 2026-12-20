import 'server-only';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/db';
import {
  categories,
  mediaAssets,
  pages,
  postRevisions,
  posts,
  postTags,
  tags,
  users,
} from '@/db/schema';
import { WACANA_ARTICLES, type WacanaArticle, type WacanaCategory } from '@/lib/data/seed-content';
import { isR2Configured } from '@/lib/storage/r2';

export interface AdminPostListItem {
  id: string;
  slug: string;
  title: string;
  categoryName: string;
  categoryType: WacanaCategory;
  authorName: string;
  status: 'draft' | 'review' | 'revision' | 'scheduled' | 'published';
  isFeatured: boolean;
  publishedAt: string | null;
  updatedAt: string;
  tagCount: number;
}

export interface AdminPostDetail {
  id: string;
  slug: string;
  title: string;
  categoryId: string;
  excerpt: string;
  bodyHtml: string;
  bodyJson: Record<string, unknown> | null;
  coverKey: string | null;
  status: 'draft' | 'review' | 'revision' | 'scheduled' | 'published';
  isFeatured: boolean;
  scheduledAt: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  canonicalUrl: string | null;
  tagNames: string[];
  revisions: {
    id: string;
    title: string;
    editorName: string;
    revisionNote: string;
    createdAt: string;
  }[];
}

export interface AdminPageListItem {
  id: string;
  slug: string;
  title: string;
  status: 'draft' | 'published' | 'archived';
  template: 'default' | 'landing' | 'legal';
  noIndex: boolean;
  authorName: string;
  updatedAt: string;
}

export interface AdminPageDetail {
  id: string;
  slug: string;
  title: string;
  bodyHtml: string;
  bodyJson: Record<string, unknown> | null;
  status: 'draft' | 'published' | 'archived';
  template: 'default' | 'landing' | 'legal';
  seoTitle: string | null;
  seoDescription: string | null;
  canonicalUrl: string | null;
  noIndex: boolean;
}

export interface CategoryOption {
  id: string;
  slug: string;
  name: string;
  type: WacanaCategory;
}

export interface MediaAssetItem {
  id: string;
  r2Key: string;
  url: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  altText: string;
  uploaderName: string;
  createdAt: string;
}

export interface PublicCmsPost {
  source: 'database' | 'fallback';
  slug: string;
  category: WacanaCategory;
  categoryLabel: string;
  title: string;
  excerpt: string;
  bodyHtml: string | null;
  authorName: string;
  authorRole: string;
  authorPortrait: string;
  publishedAt: string;
  publishedLabel: string;
  readMinutes: number;
  imagePath: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  canonicalUrl?: string | null;
  featured: boolean;
  fallbackArticle?: WacanaArticle;
}

export interface PublicStaticPage {
  slug: string;
  title: string;
  bodyHtml: string;
  template: 'default' | 'landing' | 'legal';
  seoTitle: string | null;
  seoDescription: string | null;
  canonicalUrl: string | null;
  noIndex: boolean;
  publishedAt: string | null;
  updatedAt: string;
}

const DEFAULT_CATEGORY_OPTIONS: readonly CategoryOption[] = [
  { id: 'cat-artikel', slug: 'artikel-filologi', name: 'Artikel & Filologi', type: 'artikel' },
  { id: 'cat-berita', slug: 'berita-turats', name: 'Berita Utama', type: 'berita' },
  { id: 'cat-resensi', slug: 'resensi-kitab', name: 'Resensi Kitab', type: 'resensi' },
  { id: 'cat-sanad', slug: 'kajian-sanad', name: 'Kajian Sanad', type: 'kajian_sanad' },
];

export async function getAdminCategories(): Promise<{
  source: 'database' | 'fallback';
  categories: CategoryOption[];
}> {
  try {
    const rows = await db
      .select({
        id: categories.id,
        slug: categories.slug,
        name: categories.name,
        type: categories.type,
      })
      .from(categories)
      .orderBy(asc(categories.name));

    if (rows.length === 0) {
      return { source: 'fallback', categories: [...DEFAULT_CATEGORY_OPTIONS] };
    }
    return { source: 'database', categories: rows };
  } catch {
    return { source: 'fallback', categories: [...DEFAULT_CATEGORY_OPTIONS] };
  }
}

export async function getAdminPosts(limit = 50): Promise<{
  source: 'database' | 'fallback';
  posts: AdminPostListItem[];
}> {
  try {
    const rows = await db
      .select({
        id: posts.id,
        slug: posts.slug,
        title: posts.title,
        categoryName: categories.name,
        categoryType: categories.type,
        authorName: users.name,
        status: posts.status,
        isFeatured: posts.isFeatured,
        publishedAt: posts.publishedAt,
        updatedAt: posts.updatedAt,
        tagCount: sql<number>`count(${postTags.id})::int`,
      })
      .from(posts)
      .innerJoin(categories, eq(posts.categoryId, categories.id))
      .innerJoin(users, eq(posts.authorId, users.id))
      .leftJoin(postTags, eq(posts.id, postTags.postId))
      .groupBy(posts.id, categories.name, categories.type, users.name)
      .orderBy(desc(posts.updatedAt))
      .limit(limit);

    if (rows.length === 0) {
      return { source: 'database', posts: [] };
    }

    return {
      source: 'database',
      posts: rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        categoryName: r.categoryName,
        categoryType: r.categoryType,
        authorName: r.authorName,
        status: r.status,
        isFeatured: r.isFeatured,
        publishedAt: r.publishedAt ? r.publishedAt.toISOString() : null,
        updatedAt: r.updatedAt.toISOString(),
        tagCount: r.tagCount,
      })),
    };
  } catch {
    return {
      source: 'fallback',
      posts: WACANA_ARTICLES.map((a, idx) => ({
        id: `demo-post-${idx + 1}`,
        slug: a.slug,
        title: a.title,
        categoryName: a.categoryLabel,
        categoryType: a.category,
        authorName: a.authorName,
        status: 'published' as const,
        isFeatured: Boolean(a.featured),
        publishedAt: `${a.publishedAt}T00:00:00.000Z`,
        updatedAt: `${a.publishedAt}T00:00:00.000Z`,
        tagCount: 2,
      })),
    };
  }
}

export async function getAdminPostById(id: string): Promise<AdminPostDetail | null> {
  try {
    const [row] = await db
      .select({
        id: posts.id,
        slug: posts.slug,
        title: posts.title,
        categoryId: posts.categoryId,
        excerpt: posts.excerpt,
        bodyHtml: posts.bodyHtml,
        bodyJson: posts.bodyJson,
        coverKey: posts.coverKey,
        status: posts.status,
        isFeatured: posts.isFeatured,
        scheduledAt: posts.scheduledAt,
        seoTitle: posts.seoTitle,
        seoDescription: posts.seoDescription,
        canonicalUrl: posts.canonicalUrl,
      })
      .from(posts)
      .where(eq(posts.id, id))
      .limit(1);

    if (!row) return null;

    const [tagRows, revRows] = await Promise.all([
      db
        .select({ name: tags.name })
        .from(postTags)
        .innerJoin(tags, eq(postTags.tagId, tags.id))
        .where(eq(postTags.postId, id)),
      db
        .select({
          id: postRevisions.id,
          title: postRevisions.title,
          editorName: users.name,
          revisionNote: postRevisions.revisionNote,
          createdAt: postRevisions.createdAt,
        })
        .from(postRevisions)
        .leftJoin(users, eq(postRevisions.editorId, users.id))
        .where(eq(postRevisions.postId, id))
        .orderBy(desc(postRevisions.createdAt))
        .limit(15),
    ]);

    return {
      ...row,
      bodyJson: row.bodyJson ?? null,
      scheduledAt: row.scheduledAt ? row.scheduledAt.toISOString() : null,
      tagNames: tagRows.map((t) => t.name),
      revisions: revRows.map((r) => ({
        id: r.id,
        title: r.title,
        editorName: r.editorName ?? 'Sistem',
        revisionNote: r.revisionNote,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  } catch {
    return null;
  }
}

export async function getAdminPages(limit = 50): Promise<{
  source: 'database' | 'fallback';
  pages: AdminPageListItem[];
}> {
  try {
    const rows = await db
      .select({
        id: pages.id,
        slug: pages.slug,
        title: pages.title,
        status: pages.status,
        template: pages.template,
        noIndex: pages.noIndex,
        authorName: users.name,
        updatedAt: pages.updatedAt,
      })
      .from(pages)
      .innerJoin(users, eq(pages.authorId, users.id))
      .orderBy(desc(pages.updatedAt))
      .limit(limit);

    return {
      source: 'database',
      pages: rows.map((r) => ({
        ...r,
        updatedAt: r.updatedAt.toISOString(),
      })),
    };
  } catch {
    return {
      source: 'fallback',
      pages: [
        {
          id: 'demo-page-1',
          slug: 'tentang-kami',
          title: 'Tentang Nahdlatut Turats',
          status: 'published',
          template: 'landing',
          noIndex: false,
          authorName: 'Redaksi Nahdlatut Turats',
          updatedAt: '2026-12-20T01:00:00.000Z',
        },
        {
          id: 'demo-page-2',
          slug: 'kebijakan-privasi',
          title: 'Kebijakan Privasi & Perlindungan Data',
          status: 'published',
          template: 'legal',
          noIndex: false,
          authorName: 'Redaksi Nahdlatut Turats',
          updatedAt: '2026-12-18T00:00:00.000Z',
        },
      ],
    };
  }
}

export async function getAdminPageById(id: string): Promise<AdminPageDetail | null> {
  try {
    const [row] = await db
      .select({
        id: pages.id,
        slug: pages.slug,
        title: pages.title,
        bodyHtml: pages.bodyHtml,
        bodyJson: pages.bodyJson,
        status: pages.status,
        template: pages.template,
        seoTitle: pages.seoTitle,
        seoDescription: pages.seoDescription,
        canonicalUrl: pages.canonicalUrl,
        noIndex: pages.noIndex,
      })
      .from(pages)
      .where(eq(pages.id, id))
      .limit(1);

    if (!row) return null;
    return { ...row, bodyJson: row.bodyJson ?? null };
  } catch {
    return null;
  }
}

export async function getAdminMediaAssets(limit = 60): Promise<{
  source: 'database' | 'fallback';
  r2Configured: boolean;
  assets: MediaAssetItem[];
}> {
  const r2Configured = isR2Configured();
  try {
    const rows = await db
      .select({
        id: mediaAssets.id,
        r2Key: mediaAssets.r2Key,
        url: mediaAssets.url,
        fileName: mediaAssets.fileName,
        mimeType: mediaAssets.mimeType,
        sizeBytes: mediaAssets.sizeBytes,
        altText: mediaAssets.altText,
        uploaderName: users.name,
        createdAt: mediaAssets.createdAt,
      })
      .from(mediaAssets)
      .leftJoin(users, eq(mediaAssets.uploadedBy, users.id))
      .orderBy(desc(mediaAssets.createdAt))
      .limit(limit);

    return {
      source: 'database',
      r2Configured,
      assets: rows.map((r) => ({
        ...r,
        uploaderName: r.uploaderName ?? 'Sistem',
        createdAt: r.createdAt.toISOString(),
      })),
    };
  } catch {
    return {
      source: 'fallback',
      r2Configured,
      assets: [
        {
          id: 'demo-media-1',
          r2Key: 'images/hero-manuscript.jpg',
          url: '/images/hero-manuscript.jpg',
          fileName: 'hero-manuscript.jpg',
          mimeType: 'image/jpeg',
          sizeBytes: 245_000,
          altText: 'Manuskrip kuno Nusantara dengan kaligrafi emas',
          uploaderName: 'Tim Dokumentasi',
          createdAt: '2026-12-19T12:00:00.000Z',
        },
        {
          id: 'demo-media-2',
          r2Key: 'images/card-kitab.jpg',
          url: '/images/card-kitab.jpg',
          fileName: 'card-kitab.jpg',
          mimeType: 'image/jpeg',
          sizeBytes: 198_000,
          altText: 'Lembar kitab klasik bercatatan tepi',
          uploaderName: 'Tim Dokumentasi',
          createdAt: '2026-12-19T12:05:00.000Z',
        },
      ],
    };
  }
}

function estimateReadMinutes(html: string): number {
  const words = html
    .replace(/<[^>]+>/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

function formatDateId(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export async function getPublicWacanaArticles(): Promise<WacanaArticle[]> {
  try {
    const rows = await db
      .select({
        slug: posts.slug,
        title: posts.title,
        excerpt: posts.excerpt,
        coverKey: posts.coverKey,
        bodyHtml: posts.bodyHtml,
        isFeatured: posts.isFeatured,
        publishedAt: posts.publishedAt,
        categoryType: categories.type,
        categoryName: categories.name,
        authorName: users.name,
      })
      .from(posts)
      .innerJoin(categories, eq(posts.categoryId, categories.id))
      .innerJoin(users, eq(posts.authorId, users.id))
      .where(eq(posts.status, 'published'))
      .orderBy(desc(posts.isFeatured), desc(posts.publishedAt))
      .limit(30);

    if (rows.length === 0) {
      return [...WACANA_ARTICLES];
    }

    return rows.map((r) => {
      const pubDate = r.publishedAt ?? new Date();
      return {
        slug: r.slug,
        category: r.categoryType,
        categoryLabel: r.categoryName,
        title: r.title,
        excerpt: r.excerpt,
        authorName: r.authorName,
        authorRole: 'Redaksi Nahdlatut Turats',
        authorPortrait: '/images/portrait-ulama-1.jpg',
        publishedAt: pubDate.toISOString().slice(0, 10),
        publishedLabel: formatDateId(pubDate),
        readMinutes: estimateReadMinutes(r.bodyHtml),
        imagePath: r.coverKey ?? '/images/hero-manuscript.jpg',
        arabicQuote: 'اَلْعِلْمُ نُوْرٌ',
        arabicQuoteTranslation: 'Ilmu adalah cahaya.',
        featured: r.isFeatured,
        sections: [],
      };
    });
  } catch {
    return [...WACANA_ARTICLES];
  }
}

export async function getPublicPostBySlug(slug: string): Promise<PublicCmsPost | null> {
  try {
    const [row] = await db
      .select({
        slug: posts.slug,
        title: posts.title,
        excerpt: posts.excerpt,
        bodyHtml: posts.bodyHtml,
        coverKey: posts.coverKey,
        seoTitle: posts.seoTitle,
        seoDescription: posts.seoDescription,
        canonicalUrl: posts.canonicalUrl,
        isFeatured: posts.isFeatured,
        publishedAt: posts.publishedAt,
        categoryType: categories.type,
        categoryName: categories.name,
        authorName: users.name,
      })
      .from(posts)
      .innerJoin(categories, eq(posts.categoryId, categories.id))
      .innerJoin(users, eq(posts.authorId, users.id))
      .where(and(eq(posts.slug, slug), eq(posts.status, 'published')))
      .limit(1);

    if (row) {
      const pubDate = row.publishedAt ?? new Date();
      return {
        source: 'database',
        slug: row.slug,
        category: row.categoryType,
        categoryLabel: row.categoryName,
        title: row.title,
        excerpt: row.excerpt,
        bodyHtml: row.bodyHtml,
        authorName: row.authorName,
        authorRole: 'Redaksi Nahdlatut Turats',
        authorPortrait: '/images/portrait-ulama-1.jpg',
        publishedAt: pubDate.toISOString().slice(0, 10),
        publishedLabel: formatDateId(pubDate),
        readMinutes: estimateReadMinutes(row.bodyHtml),
        imagePath: row.coverKey ?? '/images/hero-manuscript.jpg',
        seoTitle: row.seoTitle,
        seoDescription: row.seoDescription,
        canonicalUrl: row.canonicalUrl,
        featured: row.isFeatured,
      };
    }
  } catch {
    // Fallback to seed content when database is unavailable.
  }

  const fallback = WACANA_ARTICLES.find((a) => a.slug === slug);
  if (!fallback) return null;

  return {
    source: 'fallback',
    slug: fallback.slug,
    category: fallback.category,
    categoryLabel: fallback.categoryLabel,
    title: fallback.title,
    excerpt: fallback.excerpt,
    bodyHtml: null,
    authorName: fallback.authorName,
    authorRole: fallback.authorRole,
    authorPortrait: fallback.authorPortrait,
    publishedAt: fallback.publishedAt,
    publishedLabel: fallback.publishedLabel,
    readMinutes: fallback.readMinutes,
    imagePath: fallback.imagePath,
    featured: Boolean(fallback.featured),
    fallbackArticle: fallback,
  };
}

export async function getPublicPageBySlug(slug: string): Promise<PublicStaticPage | null> {
  try {
    const [row] = await db
      .select({
        slug: pages.slug,
        title: pages.title,
        bodyHtml: pages.bodyHtml,
        template: pages.template,
        seoTitle: pages.seoTitle,
        seoDescription: pages.seoDescription,
        canonicalUrl: pages.canonicalUrl,
        noIndex: pages.noIndex,
        publishedAt: pages.publishedAt,
        updatedAt: pages.updatedAt,
      })
      .from(pages)
      .where(and(eq(pages.slug, slug), eq(pages.status, 'published')))
      .limit(1);

    if (!row) return null;

    return {
      slug: row.slug,
      title: row.title,
      bodyHtml: row.bodyHtml,
      template: row.template,
      seoTitle: row.seoTitle,
      seoDescription: row.seoDescription,
      canonicalUrl: row.canonicalUrl,
      noIndex: row.noIndex,
      publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch {
    return null;
  }
}

export async function getExistingTagsBySlugs(slugs: string[]): Promise<{ id: string; slug: string }[]> {
  if (slugs.length === 0) return [];
  return db
    .select({ id: tags.id, slug: tags.slug })
    .from(tags)
    .where(inArray(tags.slug, slugs));
}
