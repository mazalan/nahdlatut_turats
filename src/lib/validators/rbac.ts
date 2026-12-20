import { z } from 'zod';

const slugSchema = z
  .string()
  .trim()
  .min(2)
  .max(64)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug wajib huruf kecil kebab-case');

const safeRouteSchema = z
  .string()
  .trim()
  .min(1)
  .max(160)
  .refine((val) => val === '#' || (val.startsWith('/admin') && !val.includes('..')), {
    message: 'Route menu harus diawali /admin atau "#" untuk parent group',
  });

export const roleCreateSchema = z.object({
  slug: slugSchema,
  name: z.string().trim().min(2).max(80),
  level: z.coerce.number().int().min(1).max(100),
  description: z.string().trim().max(240).default(''),
});

export type RoleCreateInput = z.infer<typeof roleCreateSchema>;

export const roleUpdateSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(2).max(80),
  level: z.coerce.number().int().min(1).max(100),
  description: z.string().trim().max(240).default(''),
});

export type RoleUpdateInput = z.infer<typeof roleUpdateSchema>;

export const menuCreateSchema = z.object({
  parentId: z.string().trim().min(1).max(64).nullable().optional(),
  slug: slugSchema,
  label: z.string().trim().min(2).max(80),
  icon: z.string().trim().min(1).max(40).default('circle'),
  routePath: safeRouteSchema,
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isVisible: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

export type MenuCreateInput = z.infer<typeof menuCreateSchema>;

export const menuUpdateSchema = menuCreateSchema.extend({
  id: z.string().trim().min(1).max(64),
});

export type MenuUpdateInput = z.infer<typeof menuUpdateSchema>;

export const menuPermissionUpdateSchema = z.object({
  roleId: z.string().trim().min(1).max(64),
  menuId: z.string().trim().min(1).max(64),
  canView: z.boolean(),
  canCreate: z.boolean(),
  canUpdate: z.boolean(),
  canDelete: z.boolean(),
  canPublish: z.boolean(),
  canVerify: z.boolean(),
  canExport: z.boolean(),
});

export type MenuPermissionUpdateInput = z.infer<typeof menuPermissionUpdateSchema>;

export const adminUserUpdateSchema = z.object({
  userId: z.string().trim().min(1).max(64),
  roleId: z.string().trim().min(1).max(64),
  isActive: z.boolean(),
});

export type AdminUserUpdateInput = z.infer<typeof adminUserUpdateSchema>;
