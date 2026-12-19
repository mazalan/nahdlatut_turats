import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { districts, provinces, regencies, villages } from './regions';

export const ulama = pgTable(
  'ulama',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    fullName: text('full_name').notNull(),
    arabicName: text('arabic_name'),
    epithet: text('epithet'),
    birthYear: integer('birth_year'),
    deathYear: integer('death_year'),
    hijriSpan: text('hijri_span'),
    pesantrenName: text('pesantren_name'),
    provinceId: text('province_id').references(() => provinces.id, { onDelete: 'set null' }),
    regencyId: text('regency_id').references(() => regencies.id, { onDelete: 'set null' }),
    districtId: text('district_id').references(() => districts.id, { onDelete: 'set null' }),
    villageId: text('village_id').references(() => villages.id, { onDelete: 'set null' }),
    primaryFields: jsonb('primary_fields').$type<string[]>().notNull().default([]),
    bioHtml: text('bio_html').notNull().default(''),
    portraitKey: text('portrait_key'),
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
