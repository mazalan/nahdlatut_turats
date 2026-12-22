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
import { posts } from './editorial';

export const pageStatusEnum = pgEnum('page_status', ['draft', 'published', 'archived']);
export const pageTemplateEnum = pgEnum('page_template', ['default', 'landing', 'legal']);

export type PageEditorMode = 'editorial' | 'visual';

export const pages = pgTable(
  'pages',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    editorMode: text('editor_mode').$type<PageEditorMode>().notNull().default('editorial'),
    bodyJson: jsonb('body_json').$type<Record<string, unknown>>(),
    bodyHtml: text('body_html').notNull(),
    status: pageStatusEnum('status').notNull().default('draft'),
    template: pageTemplateEnum('template').notNull().default('default'),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
    ogImageKey: text('og_image_key'),
    canonicalUrl: text('canonical_url'),
    noIndex: boolean('no_index').notNull().default(false),
    authorId: text('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('pages_slug_idx').on(t.slug),
    index('pages_status_idx').on(t.status),
    index('pages_author_idx').on(t.authorId),
  ],
);

export const tags = pgTable(
  'tags',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('tags_slug_idx').on(t.slug)],
);

export const postTags = pgTable(
  'post_tags',
  {
    id: text('id').primaryKey(),
    postId: text('post_id')
      .notNull()
      .references(() => posts.id, { onDelete: 'cascade' }),
    tagId: text('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
  },
  (t) => [
    uniqueIndex('post_tags_unique_idx').on(t.postId, t.tagId),
    index('post_tags_tag_idx').on(t.tagId),
  ],
);

export const postRevisions = pgTable(
  'post_revisions',
  {
    id: text('id').primaryKey(),
    postId: text('post_id')
      .notNull()
      .references(() => posts.id, { onDelete: 'cascade' }),
    editorId: text('editor_id').references(() => users.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    bodyJson: jsonb('body_json').$type<Record<string, unknown>>(),
    bodyHtml: text('body_html').notNull(),
    revisionNote: text('revision_note').notNull().default('Pembaruan naskah'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('post_revisions_post_created_idx').on(t.postId, t.createdAt),
    index('post_revisions_editor_idx').on(t.editorId),
  ],
);

export const mediaAssets = pgTable(
  'media_assets',
  {
    id: text('id').primaryKey(),
    r2Key: text('r2_key').notNull(),
    url: text('url').notNull(),
    fileName: text('file_name').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    originalBytes: integer('original_bytes'),
    width: integer('width'),
    height: integer('height'),
    blurDataUrl: text('blur_data_url'),
    storageDriver: text('storage_driver').notNull().default('r2'),
    altText: text('alt_text').notNull().default(''),
    uploadedBy: text('uploaded_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('media_assets_r2_key_idx').on(t.r2Key),
    index('media_assets_mime_idx').on(t.mimeType),
    index('media_assets_created_idx').on(t.createdAt),
    index('media_assets_uploaded_by_idx').on(t.uploadedBy),
  ],
);
