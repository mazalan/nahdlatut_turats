import {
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
import { maktabahBooks, maktabahCategories } from './maktabah';

export const digitizationScriptEnum = pgEnum('digitization_script_type', [
  'arab',
  'pegon',
  'jawi',
]);

export const digitizationProjectStatusEnum = pgEnum('digitization_project_status', [
  'draft',
  'processing',
  'reviewing',
  'published',
]);

export const digitizationPageStatusEnum = pgEnum('digitization_page_status', [
  'queued',
  'processing',
  'ocr_done',
  'reviewed',
  'failed',
]);

export const digitizationProjects = pgTable(
  'digitization_projects',
  {
    id: text('id').primaryKey(),
    titleAr: text('title_ar').notNull(),
    titleLatin: text('title_latin').notNull(),
    authorNameAr: text('author_name_ar').notNull(),
    authorNameLatin: text('author_name_latin').notNull(),
    categoryId: text('category_id')
      .notNull()
      .references(() => maktabahCategories.id, { onDelete: 'restrict' }),
    scriptType: digitizationScriptEnum('script_type').notNull().default('arab'),
    editionInfo: text('edition_info'),
    status: digitizationProjectStatusEnum('status').notNull().default('draft'),
    totalPages: integer('total_pages').notNull().default(0),
    processedPages: integer('processed_pages').notNull().default(0),
    reviewedPages: integer('reviewed_pages').notNull().default(0),
    publishedBookId: text('published_book_id').references(() => maktabahBooks.id, {
      onDelete: 'set null',
    }),
    createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('digitization_projects_status_idx').on(t.status),
    index('digitization_projects_category_idx').on(t.categoryId),
    index('digitization_projects_created_by_idx').on(t.createdBy),
  ],
);

export const digitizationPages = pgTable(
  'digitization_pages',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => digitizationProjects.id, { onDelete: 'cascade' }),
    pageNumber: integer('page_number').notNull(),
    imageR2Key: text('image_r2_key').notNull(),
    imageUrl: text('image_url').notNull(),
    status: digitizationPageStatusEnum('status').notNull().default('queued'),
    headingAr: text('heading_ar'),
    matanAr: text('matan_ar'),
    syarahAr: text('syarah_ar'),
    footnotesAr: text('footnotes_ar'),
    uncertainWords: jsonb('uncertain_words').$type<string[]>().notNull().default([]),
    ocrModelUsed: text('ocr_model_used'),
    errorMessage: text('error_message'),
    reviewedBy: text('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('digitization_pages_proj_num_idx').on(t.projectId, t.pageNumber),
    index('digitization_pages_status_idx').on(t.projectId, t.status),
  ],
);
