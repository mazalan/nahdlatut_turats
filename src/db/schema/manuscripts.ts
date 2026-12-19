import {
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { ulama } from './ulama';

export const scriptTypeEnum = pgEnum('script_type', ['pegon', 'arab', 'jawi', 'carakan']);
export const manuscriptStatusEnum = pgEnum('manuscript_status', [
  'pending',
  'verified',
  'restoration',
  'digital',
]);
export const accessLevelEnum = pgEnum('access_level', ['public', 'researcher']);

export const manuscripts = pgTable(
  'manuscripts',
  {
    id: text('id').primaryKey(),
    inventoryCode: text('inventory_code').notNull(),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    arabicTitle: text('arabic_title'),
    authorUlamaId: text('author_ulama_id').references(() => ulama.id, { onDelete: 'set null' }),
    collectionOwner: text('collection_owner').notNull(),
    scriptType: scriptTypeEnum('script_type').notNull(),
    material: text('material').notNull(),
    dimensions: text('dimensions'),
    inkNotes: text('ink_notes'),
    colophon: text('colophon'),
    physicalCondition: text('physical_condition').notNull(),
    status: manuscriptStatusEnum('status').notNull().default('pending'),
    accessLevel: accessLevelEnum('access_level').notNull().default('public'),
    totalPages: integer('total_pages').notNull().default(0),
    coverKey: text('cover_key'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('manuscripts_code_idx').on(t.inventoryCode),
    uniqueIndex('manuscripts_slug_idx').on(t.slug),
    index('manuscripts_author_idx').on(t.authorUlamaId),
    index('manuscripts_status_idx').on(t.status),
    index('manuscripts_script_idx').on(t.scriptType),
  ],
);

export const manuscriptPages = pgTable(
  'manuscript_pages',
  {
    id: text('id').primaryKey(),
    manuscriptId: text('manuscript_id')
      .notNull()
      .references(() => manuscripts.id, { onDelete: 'cascade' }),
    pageNumber: integer('page_number').notNull(),
    imageKey: text('image_key').notNull(),
    transcriptionArab: text('transcription_arab'),
    transliterationLatin: text('transliteration_latin'),
    translationId: text('translation_id'),
    tahqiqNote: text('tahqiq_note'),
  },
  (t) => [uniqueIndex('manuscript_page_unique_idx').on(t.manuscriptId, t.pageNumber)],
);
