import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { users } from './auth';

export const contentTypeEnum = pgEnum('content_type', [
  'artikel',
  'berita',
  'resensi',
  'kajian_sanad',
]);

export const postStatusEnum = pgEnum('post_status', [
  'draft',
  'review',
  'revision',
  'scheduled',
  'published',
]);

export type PostFormat =
  | 'artikel'
  | 'berita'
  | 'resensi'
  | 'kajian_sanad'
  | 'biografi'
  | 'opini'
  | 'galeri';

export const categories = pgTable(
  'categories',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    type: contentTypeEnum('type').notNull().default('artikel'),
    parentId: text('parent_id'),
    color: text('color').notNull().default('#14533b'),
    icon: text('icon').notNull().default('book-open'),
    sortOrder: integer('sort_order').notNull().default(0),
    description: text('description'),
  },
  (t) => [
    uniqueIndex('categories_slug_idx').on(t.slug),
    index('categories_type_idx').on(t.type),
    index('categories_parent_idx').on(t.parentId),
  ],
);

export interface PostReviewMeta {
  rating?: number;
  bookTitle?: string;
  bookAuthor?: string;
  bookSlug?: string;
  publisher?: string;
  isbn?: string;
  pageCount?: number;
  location?: string;
  sourceName?: string;
  era?: string;
  regionName?: string;
}

export const posts = pgTable(
  'posts',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    authorId: text('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    reviewerId: text('reviewer_id').references(() => users.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    excerpt: text('excerpt').notNull(),
    postFormat: text('post_format').$type<PostFormat>().notNull().default('artikel'),
    bodyJson: jsonb('body_json').$type<Record<string, unknown>>(),
    bodyHtml: text('body_html').notNull(),
    coverKey: text('cover_key'),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
    ogImageKey: text('og_image_key'),
    canonicalUrl: text('canonical_url'),
    isFeatured: boolean('is_featured').notNull().default(false),
    status: postStatusEnum('status').notNull().default('draft'),
    meta: jsonb('meta').$type<PostReviewMeta>().notNull().default({}),
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('posts_slug_idx').on(t.slug),
    index('posts_category_status_idx').on(t.categoryId, t.status),
    index('posts_author_id_idx').on(t.authorId),
    index('posts_published_at_idx').on(t.publishedAt),
    index('posts_featured_idx').on(t.isFeatured, t.status),
    index('posts_format_idx').on(t.postFormat),
    index('posts_reviewer_idx').on(t.reviewerId),
  ],
);

export const postCategories = pgTable(
  'post_categories',
  {
    id: text('id').primaryKey(),
    postId: text('post_id')
      .notNull()
      .references(() => posts.id, { onDelete: 'cascade' }),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'cascade' }),
    isPrimary: boolean('is_primary').notNull().default(false),
  },
  (t) => [
    uniqueIndex('post_categories_unique_idx').on(t.postId, t.categoryId),
    index('post_categories_category_idx').on(t.categoryId),
  ],
);
