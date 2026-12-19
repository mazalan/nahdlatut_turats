import { index, pgTable, text, uniqueIndex } from 'drizzle-orm/pg-core';

export const provinces = pgTable(
  'provinces',
  {
    id: text('id').primaryKey(),
    code: text('code').notNull(),
    name: text('name').notNull(),
  },
  (t) => [uniqueIndex('provinces_code_idx').on(t.code), index('provinces_name_idx').on(t.name)],
);

export const regencies = pgTable(
  'regencies',
  {
    id: text('id').primaryKey(),
    provinceId: text('province_id')
      .notNull()
      .references(() => provinces.id, { onDelete: 'restrict' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
  },
  (t) => [
    uniqueIndex('regencies_code_idx').on(t.code),
    index('regencies_province_id_idx').on(t.provinceId),
  ],
);

export const districts = pgTable(
  'districts',
  {
    id: text('id').primaryKey(),
    regencyId: text('regency_id')
      .notNull()
      .references(() => regencies.id, { onDelete: 'restrict' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
  },
  (t) => [
    uniqueIndex('districts_code_idx').on(t.code),
    index('districts_regency_id_idx').on(t.regencyId),
  ],
);

export const villages = pgTable(
  'villages',
  {
    id: text('id').primaryKey(),
    districtId: text('district_id')
      .notNull()
      .references(() => districts.id, { onDelete: 'restrict' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
  },
  (t) => [
    uniqueIndex('villages_code_idx').on(t.code),
    index('villages_district_id_idx').on(t.districtId),
  ],
);
