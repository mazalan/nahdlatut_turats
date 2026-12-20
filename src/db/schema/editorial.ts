import {
  boolean,
  index,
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

export const categories = pgTable(
  'categories',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    type: contentTypeEnum('type').notNull(),
    description: text('description'),
  },
  (t) => [uniqueIndex('categories_slug_idx').on(t.slug), index('categories_type_idx').on(t.type)],
);

export interface PostReviewMeta {
  rating?: number;
  publisher?: string;
  isbn?: string;
  pageCount?: number;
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
  ],
);
