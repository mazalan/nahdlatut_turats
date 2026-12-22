import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { users } from './auth';

export type ArchiveVisibility = 'private' | 'team' | 'role_level' | 'shared';
export type ArchiveItemKind = 'image' | 'pdf';
export type ArchiveObjectType =
  | 'manuscript'
  | 'printed_book'
  | 'document'
  | 'photo'
  | 'inscription'
  | 'other';
export type ArchiveScriptType = 'arab' | 'pegon' | 'jawi' | 'latin' | 'mixed' | 'none';
export type ArchiveCurationStatus = 'draft' | 'submitted' | 'verified' | 'archived';
export type ArchiveShareTargetType = 'item' | 'folder';
export type ArchiveShareSubjectType = 'user' | 'role';
export type ArchiveSharePermission = 'view' | 'download' | 'edit';

export interface ArchiveExifMetadata {
  cameraMake?: string;
  cameraModel?: string;
  dateTimeOriginal?: string;
  orientation?: number;
  densityDpi?: number;
  gpsLatitude?: number;
  gpsLongitude?: number;
}

export const archiveSettings = pgTable('archive_settings', {
  id: text('id').primaryKey().default('default'),
  maxFileSizeMb: integer('max_file_size_mb').notNull().default(50),
  previewWebpQuality: integer('preview_webp_quality').notNull().default(92),
  previewMaxPx: integer('preview_max_px').notNull().default(3200),
  teamMinRoleLevel: integer('team_min_role_level').notNull().default(50),
  trashRetentionDays: integer('trash_retention_days').notNull().default(30),
  allowContributorUpload: boolean('allow_contributor_upload').notNull().default(true),
  updatedBy: text('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const archiveFolders = pgTable(
  'archive_folders',
  {
    id: text('id').primaryKey(),
    parentId: text('parent_id').references((): AnyPgColumn => archiveFolders.id, {
      onDelete: 'cascade',
    }),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    ownerId: text('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    visibility: text('visibility').$type<ArchiveVisibility>().notNull().default('private'),
    minRoleLevel: integer('min_role_level'),
    provinceId: text('province_id'),
    regencyId: text('regency_id'),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('archive_folders_parent_idx').on(t.parentId),
    index('archive_folders_owner_idx').on(t.ownerId),
    index('archive_folders_visibility_idx').on(t.visibility),
    index('archive_folders_deleted_idx').on(t.deletedAt),
  ],
);

export const archiveItems = pgTable(
  'archive_items',
  {
    id: text('id').primaryKey(),
    folderId: text('folder_id').references(() => archiveFolders.id, { onDelete: 'set null' }),
    ownerId: text('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    originalFileName: text('original_file_name').notNull(),
    mimeType: text('mime_type').notNull(),
    kind: text('kind').$type<ArchiveItemKind>().notNull().default('image'),

    // 3-tier preservation storage
    masterKey: text('master_key').notNull(),
    masterSizeBytes: integer('master_size_bytes').notNull(),
    masterSha256: text('master_sha256').notNull(),
    previewKey: text('preview_key'),
    previewSizeBytes: integer('preview_size_bytes'),
    thumbKey: text('thumb_key'),
    thumbSizeBytes: integer('thumb_size_bytes'),
    storageDriver: text('storage_driver').$type<'local' | 'r2'>().notNull().default('local'),

    // Media dimensions & EXIF metadata (private GPS stored in DB, stripped from preview/thumb)
    width: integer('width'),
    height: integer('height'),
    blurDataUrl: text('blur_data_url'),
    capturedAt: timestamp('captured_at', { withTimezone: true }),
    exifJson: jsonb('exif_json').$type<ArchiveExifMetadata>().notNull().default({}),

    // Archival cataloging & fast search
    objectType: text('object_type').$type<ArchiveObjectType>().notNull().default('manuscript'),
    scriptType: text('script_type').$type<ArchiveScriptType>().notNull().default('arab'),
    curationStatus: text('curation_status')
      .$type<ArchiveCurationStatus>()
      .notNull()
      .default('draft'),
    collectorName: text('collector_name'),
    estimatedPeriod: text('estimated_period'),
    foundDate: text('found_date'),
    provinceId: text('province_id'),
    regencyId: text('regency_id'),
    tags: text('tags').array().notNull().default([]),
    searchNormalized: text('search_normalized').notNull().default(''),

    // Access control (private by default!)
    visibility: text('visibility').$type<ArchiveVisibility>().notNull().default('private'),
    minRoleLevel: integer('min_role_level'),

    // Soft-delete trash bin
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    deletedBy: text('deleted_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('archive_items_folder_idx').on(t.folderId),
    index('archive_items_owner_idx').on(t.ownerId),
    index('archive_items_visibility_idx').on(t.visibility),
    index('archive_items_status_idx').on(t.curationStatus),
    index('archive_items_object_type_idx').on(t.objectType),
    index('archive_items_script_type_idx').on(t.scriptType),
    index('archive_items_deleted_idx').on(t.deletedAt),
    index('archive_items_sha256_idx').on(t.masterSha256),
    index('archive_items_created_idx').on(t.createdAt),
    index('archive_items_province_idx').on(t.provinceId),
  ],
);

export const archiveShares = pgTable(
  'archive_shares',
  {
    id: text('id').primaryKey(),
    targetType: text('target_type').$type<ArchiveShareTargetType>().notNull(),
    targetId: text('target_id').notNull(),
    subjectType: text('subject_type').$type<ArchiveShareSubjectType>().notNull(),
    subjectId: text('subject_id').notNull(),
    permission: text('permission').$type<ArchiveSharePermission>().notNull().default('view'),
    grantedBy: text('granted_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('archive_shares_unique_idx').on(
      t.targetType,
      t.targetId,
      t.subjectType,
      t.subjectId,
    ),
    index('archive_shares_target_idx').on(t.targetType, t.targetId),
    index('archive_shares_subject_idx').on(t.subjectType, t.subjectId),
  ],
);

export type ArchiveSettingsRow = typeof archiveSettings.$inferSelect;
export type ArchiveFolderRow = typeof archiveFolders.$inferSelect;
export type ArchiveItemRow = typeof archiveItems.$inferSelect;
export type ArchiveShareRow = typeof archiveShares.$inferSelect;
