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
import { districts, provinces, regencies, villages } from './regions';

export const workTypeEnum = pgEnum('ulama_work_type', [
  'kitab_cetak',
  'manuskrip',
  'risalah',
  'terjemah',
]);

export const ulama = pgTable(
  'ulama',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    fullName: text('full_name').notNull(),
    arabicName: text('arabic_name'),
    arabicNormalized: text('arabic_normalized'),
    epithet: text('epithet'),
    birthYear: integer('birth_year'),
    deathYear: integer('death_year'),
    century: integer('century'),
    hijriSpan: text('hijri_span'),
    indexLetterLatin: text('index_letter_latin'),
    indexLetterArabic: text('index_letter_arabic'),
    pesantrenName: text('pesantren_name'),
    provinceId: text('province_id').references(() => provinces.id, { onDelete: 'set null' }),
    regencyId: text('regency_id').references(() => regencies.id, { onDelete: 'set null' }),
    districtId: text('district_id').references(() => districts.id, { onDelete: 'set null' }),
    villageId: text('village_id').references(() => villages.id, { onDelete: 'set null' }),
    primaryFields: jsonb('primary_fields').$type<string[]>().notNull().default([]),
    bioHtml: text('bio_html').notNull().default(''),
    portraitKey: text('portrait_key'),
    isFeatured: boolean('is_featured').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('ulama_slug_idx').on(t.slug),
    index('ulama_province_idx').on(t.provinceId),
    index('ulama_regency_idx').on(t.regencyId),
    index('ulama_district_idx').on(t.districtId),
    index('ulama_village_idx').on(t.villageId),
    index('ulama_death_year_idx').on(t.deathYear),
    index('ulama_century_idx').on(t.century),
    index('ulama_arabic_norm_idx').on(t.arabicNormalized),
    index('ulama_latin_letter_idx').on(t.indexLetterLatin),
    index('ulama_featured_idx').on(t.isFeatured),
  ],
);

export const ulamaWorks = pgTable(
  'ulama_works',
  {
    id: text('id').primaryKey(),
    ulamaId: text('ulama_id')
      .notNull()
      .references(() => ulama.id, { onDelete: 'cascade' }),
    titleLatin: text('title_latin').notNull(),
    titleAr: text('title_ar'),
    arabicNormalized: text('arabic_normalized'),
    field: text('field').notNull(),
    workType: workTypeEnum('work_type').notNull().default('kitab_cetak'),
    yearWritten: text('year_written'),
    publisherInfo: text('publisher_info'),
    summary: text('summary').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('ulama_works_ulama_idx').on(t.ulamaId),
    index('ulama_works_field_idx').on(t.field),
    index('ulama_works_type_idx').on(t.workType),
    index('ulama_works_arabic_norm_idx').on(t.arabicNormalized),
  ],
);

export const ulamaSanad = pgTable(
  'ulama_sanad',
  {
    id: text('id').primaryKey(),
    teacherUlamaId: text('teacher_ulama_id')
      .notNull()
      .references(() => ulama.id, { onDelete: 'cascade' }),
    studentUlamaId: text('student_ulama_id')
      .notNull()
      .references(() => ulama.id, { onDelete: 'cascade' }),
    sanadField: text('sanad_field').notNull(),
    sourceNote: text('source_note'),
  },
  (t) => [
    index('ulama_sanad_teacher_idx').on(t.teacherUlamaId),
    index('ulama_sanad_student_idx').on(t.studentUlamaId),
  ],
);
