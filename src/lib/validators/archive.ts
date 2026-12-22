import { z } from 'zod';

export const archiveVisibilitySchema = z.enum(['private', 'team', 'role_level', 'shared']);
export const archiveObjectTypeSchema = z.enum([
  'manuscript',
  'printed_book',
  'document',
  'photo',
  'inscription',
  'other',
]);
export const archiveScriptTypeSchema = z.enum(['arab', 'pegon', 'jawi', 'latin', 'mixed', 'none']);
export const archiveCurationStatusSchema = z.enum(['draft', 'submitted', 'verified', 'archived']);
export const archiveSharePermissionSchema = z.enum(['view', 'download', 'edit']);

export const archiveFolderCreateSchema = z.object({
  parentId: z.string().trim().min(2).max(120).nullable().optional(),
  name: z.string().trim().min(1, 'Nama folder wajib diisi.').max(100),
  description: z.string().trim().max(400).default(''),
  visibility: archiveVisibilitySchema.default('private'),
  minRoleLevel: z.number().int().min(10).max(100).nullable().optional(),
  provinceId: z.string().trim().max(40).nullable().optional(),
  regencyId: z.string().trim().max(40).nullable().optional(),
});

export const archiveFolderUpdateSchema = z.object({
  id: z.string().trim().min(2).max(120),
  name: z.string().trim().min(1).max(100).optional(),
  description: z.string().trim().max(400).optional(),
  parentId: z.string().trim().min(2).max(120).nullable().optional(),
});

export const archiveItemUpdateSchema = z.object({
  id: z.string().trim().min(2).max(120),
  title: z.string().trim().min(1, 'Judul wajib diisi.').max(160),
  description: z.string().trim().max(4000).default(''),
  folderId: z.string().trim().min(2).max(120).nullable().optional(),
  objectType: archiveObjectTypeSchema.default('manuscript'),
  scriptType: archiveScriptTypeSchema.default('arab'),
  curationStatus: archiveCurationStatusSchema.default('draft'),
  collectorName: z.string().trim().max(160).nullable().optional(),
  estimatedPeriod: z.string().trim().max(100).nullable().optional(),
  foundDate: z.string().trim().max(40).nullable().optional(),
  provinceId: z.string().trim().max(40).nullable().optional(),
  regencyId: z.string().trim().max(40).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
});

export const archiveMoveSchema = z.object({
  itemIds: z.array(z.string().trim().min(2).max(120)).min(1).max(100),
  targetFolderId: z.string().trim().min(2).max(120).nullable(),
});

export const archiveShareUpdateSchema = z.object({
  targetType: z.enum(['item', 'folder']),
  targetId: z.string().trim().min(2).max(120),
  visibility: archiveVisibilitySchema,
  minRoleLevel: z.number().int().min(10).max(100).nullable().optional(),
  grants: z
    .array(
      z.object({
        subjectType: z.enum(['user', 'role']),
        subjectId: z.string().trim().min(1).max(120),
        permission: archiveSharePermissionSchema,
      }),
    )
    .max(50)
    .default([]),
});

export const archiveSettingsUpdateSchema = z.object({
  maxFileSizeMb: z.number().int().min(5).max(200),
  previewWebpQuality: z.number().int().min(80).max(98),
  previewMaxPx: z.number().int().min(1600).max(6000),
  teamMinRoleLevel: z.number().int().min(20).max(100),
  trashRetentionDays: z.number().int().min(7).max(365),
  allowContributorUpload: z.boolean(),
});

export const archiveToDigitizeSchema = z.object({
  itemIds: z.array(z.string().trim().min(2).max(120)).min(1).max(100),
  titleLatin: z.string().trim().min(2).max(180),
  titleAr: z.string().trim().max(180).optional(),
  authorNameLatin: z.string().trim().max(160).optional(),
  authorNameAr: z.string().trim().max(160).optional(),
  categoryId: z.string().trim().min(2).max(40).default('mcat-41'),
  scriptType: z.enum(['arab', 'pegon', 'jawi']).default('arab'),
});
