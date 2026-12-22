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
import { ulama } from './ulama';

export const coverThemeEnum = pgEnum('maktabah_cover_theme', [
  'emerald',
  'maroon',
  'navy',
  'leather',
  'gold',
]);

export const syncStatusEnum = pgEnum('maktabah_sync_status', ['partial', 'syncing', 'complete']);

export const translationStyleEnum = pgEnum('maktabah_translation_style', [
  'modern_id',
  'tahqiq_pesantren',
]);

export const syncJobStatusEnum = pgEnum('maktabah_sync_job_status', [
  'queued',
  'running',
  'done',
  'failed',
]);

export const maktabahCategories = pgTable(
  'maktabah_categories',
  {
    id: text('id').primaryKey(),
    shamelaCategoryId: integer('shamela_category_id').notNull(),
    nameAr: text('name_ar').notNull(),
    nameId: text('name_id').notNull(),
    slug: text('slug').notNull(),
    coverTheme: coverThemeEnum('cover_theme').notNull().default('emerald'),
    sortOrder: integer('sort_order').notNull().default(0),
    isVisible: boolean('is_visible').notNull().default(true),
  },
  (t) => [
    uniqueIndex('maktabah_cat_shamela_idx').on(t.shamelaCategoryId),
    uniqueIndex('maktabah_cat_slug_idx').on(t.slug),
  ],
);

export const maktabahBooks = pgTable(
  'maktabah_books',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    shamelaBookId: integer('shamela_book_id'),
    turathBookId: integer('turath_book_id'),
    ketabOnlineBookId: integer('ketab_online_book_id'),
    defaultEdition: text('default_edition').notNull().default('cet2'),
    categoryId: text('category_id')
      .notNull()
      .references(() => maktabahCategories.id, { onDelete: 'restrict' }),
    titleAr: text('title_ar').notNull(),
    titleLatin: text('title_latin').notNull(),
    arabicNormalized: text('arabic_normalized').notNull(),
    authorNameAr: text('author_name_ar').notNull(),
    authorNameLatin: text('author_name_latin').notNull(),
    authorUlamaId: text('author_ulama_id').references(() => ulama.id, { onDelete: 'set null' }),
    publisherInfo: text('publisher_info'),
    editionInfo: text('edition_info'),
    bookInfoAr: text('book_info_ar'),
    turathAuthorId: integer('turath_author_id'),
    totalPages: integer('total_pages').notNull().default(1),
    totalVolumes: integer('total_volumes').notNull().default(1),
    coverImageKey: text('cover_image_key'),
    syncStatus: syncStatusEnum('sync_status').notNull().default('partial'),
    curationTag: text('curation_tag').notNull().default('unreviewed'),
    curationNote: text('curation_note').notNull().default(''),
    isCuratedLocal: boolean('is_curated_local').notNull().default(false),
    isPublished: boolean('is_published').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('maktabah_books_slug_idx').on(t.slug),
    uniqueIndex('maktabah_books_shamela_idx').on(t.shamelaBookId),
    uniqueIndex('maktabah_books_turath_idx').on(t.turathBookId),
    uniqueIndex('maktabah_books_ketab_online_idx').on(t.ketabOnlineBookId),
    index('maktabah_books_category_idx').on(t.categoryId),
    index('maktabah_books_arabic_norm_idx').on(t.arabicNormalized),
    index('maktabah_books_author_ulama_idx').on(t.authorUlamaId),
    index('maktabah_books_turath_author_idx').on(t.turathAuthorId),
    index('maktabah_books_curation_tag_idx').on(t.curationTag),
    // Trigram indexes back the `ILIKE '%…%'` catalogue/search queries (migration 0014).
    index('maktabah_books_title_ar_trgm_idx').using('gin', t.titleAr.op('gin_trgm_ops')),
    index('maktabah_books_title_latin_trgm_idx').using('gin', t.titleLatin.op('gin_trgm_ops')),
    index('maktabah_books_arabic_norm_trgm_idx').using('gin', t.arabicNormalized.op('gin_trgm_ops')),
    index('maktabah_books_author_ar_trgm_idx').using('gin', t.authorNameAr.op('gin_trgm_ops')),
    index('maktabah_books_author_latin_trgm_idx').using('gin', t.authorNameLatin.op('gin_trgm_ops')),
  ],
);

export const maktabahToc = pgTable(
  'maktabah_toc',
  {
    id: text('id').primaryKey(),
    bookId: text('book_id')
      .notNull()
      .references(() => maktabahBooks.id, { onDelete: 'cascade' }),
    parentId: text('parent_id'),
    level: integer('level').notNull().default(1),
    titleAr: text('title_ar').notNull(),
    pageNumber: integer('page_number').notNull(),
    volumeNumber: integer('volume_number').notNull().default(1),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (t) => [index('maktabah_toc_book_sort_idx').on(t.bookId, t.sortOrder)],
);

export const maktabahPages = pgTable(
  'maktabah_pages',
  {
    id: text('id').primaryKey(),
    bookId: text('book_id')
      .notNull()
      .references(() => maktabahBooks.id, { onDelete: 'cascade' }),
    editionCode: text('edition_code').notNull().default('cet2'),
    pageNumber: integer('page_number').notNull(),
    volumeNumber: integer('volume_number').notNull().default(1),
    shamelaPageId: text('shamela_page_id'),
    bodyRawAr: text('body_raw_ar').notNull(),
    matanAr: text('matan_ar'),
    syarahAr: text('syarah_ar'),
    footnotesAr: text('footnotes_ar'),
    bodyDiacritizedAr: text('body_diacritized_ar'),
    bodyNormalizedAr: text('body_normalized_ar').notNull(),
    citationMarkdown: text('citation_markdown'),
    isCuratedLocal: boolean('is_curated_local').notNull().default(false),
    verifiedBy: text('verified_by').references(() => users.id, { onDelete: 'set null' }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('maktabah_pages_edition_unique_idx').on(
      t.bookId,
      t.editionCode,
      t.volumeNumber,
      t.pageNumber,
    ),
    index('maktabah_pages_book_idx').on(t.bookId),
    index('maktabah_pages_verified_by_idx').on(t.verifiedBy),
    index('maktabah_pages_body_norm_trgm_idx').using('gin', t.bodyNormalizedAr.op('gin_trgm_ops')),
  ],
);

export const maktabahTranslations = pgTable(
  'maktabah_translations',
  {
    id: text('id').primaryKey(),
    pageId: text('page_id')
      .notNull()
      .references(() => maktabahPages.id, { onDelete: 'cascade' }),
    style: translationStyleEnum('style').notNull().default('modern_id'),
    targetLang: text('target_lang').notNull().default('id'),
    translatedText: text('translated_text').notNull(),
    modelUsed: text('model_used').notNull(),
    promptVersion: text('prompt_version').notNull().default('v1'),
    generatedBy: text('generated_by').references(() => users.id, { onDelete: 'set null' }),
    isVerified: boolean('is_verified').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('maktabah_trans_unique_idx').on(t.pageId, t.style, t.targetLang),
    index('maktabah_trans_page_idx').on(t.pageId),
    index('maktabah_trans_generated_by_idx').on(t.generatedBy),
  ],
);

export const maktabahSyncJobs = pgTable(
  'maktabah_sync_jobs',
  {
    id: text('id').primaryKey(),
    bookId: text('book_id')
      .notNull()
      .references(() => maktabahBooks.id, { onDelete: 'cascade' }),
    status: syncJobStatusEnum('status').notNull().default('queued'),
    syncedPages: integer('synced_pages').notNull().default(0),
    totalPages: integer('total_pages').notNull().default(0),
    lastError: text('last_error'),
    createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('maktabah_sync_jobs_book_idx').on(t.bookId, t.status),
    index('maktabah_sync_jobs_created_by_idx').on(t.createdBy),
  ],
);

export const maktabahUserLibrary = pgTable(
  'maktabah_user_library',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    bookId: text('book_id')
      .notNull()
      .references(() => maktabahBooks.id, { onDelete: 'cascade' }),
    isFavorite: boolean('is_favorite').notNull().default(false),
    isDownloaded: boolean('is_downloaded').notNull().default(false),
    preferredEdition: text('preferred_edition').notNull().default('cet2'),
    lastVolumeNumber: integer('last_volume_number').notNull().default(1),
    lastPageNumber: integer('last_page_number').notNull().default(1),
    downloadedAt: timestamp('downloaded_at', { withTimezone: true }),
    lastReadAt: timestamp('last_read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('maktabah_user_lib_unique_idx').on(t.userId, t.bookId),
    index('maktabah_user_lib_user_dl_idx').on(t.userId, t.isDownloaded),
    index('maktabah_user_lib_user_fav_idx').on(t.userId, t.isFavorite),
  ],
);

export const maktabahBookmarks = pgTable(
  'maktabah_bookmarks',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    bookId: text('book_id')
      .notNull()
      .references(() => maktabahBooks.id, { onDelete: 'cascade' }),
    editionCode: text('edition_code').notNull().default('cet2'),
    volumeNumber: integer('volume_number').notNull().default(1),
    pageNumber: integer('page_number').notNull(),
    label: text('label').notNull().default(''),
    excerptAr: text('excerpt_ar').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('maktabah_bookmarks_unique_idx').on(
      t.userId,
      t.bookId,
      t.editionCode,
      t.volumeNumber,
      t.pageNumber,
    ),
    index('maktabah_bookmarks_user_book_idx').on(t.userId, t.bookId),
  ],
);

export const maktabahAnnotations = pgTable(
  'maktabah_annotations',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    bookId: text('book_id')
      .notNull()
      .references(() => maktabahBooks.id, { onDelete: 'cascade' }),
    editionCode: text('edition_code').notNull().default('cet2'),
    volumeNumber: integer('volume_number').notNull().default(1),
    pageNumber: integer('page_number').notNull(),
    selectedTextAr: text('selected_text_ar').notNull(),
    highlightColor: text('highlight_color').notNull().default('yellow'),
    noteText: text('note_text').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('maktabah_annotations_user_page_idx').on(
      t.userId,
      t.bookId,
      t.editionCode,
      t.volumeNumber,
      t.pageNumber,
    ),
    index('maktabah_annotations_user_created_idx').on(t.userId, t.createdAt),
  ],
);

export const maktabahCurationSettings = pgTable('maktabah_curation_settings', {
  id: text('id').primaryKey(),
  visibilityMode: text('visibility_mode').notNull().default('show_all'),
  watchlistKeywords: jsonb('watchlist_keywords').$type<string[]>().notNull().default([]),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
