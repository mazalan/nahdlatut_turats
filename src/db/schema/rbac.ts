import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';

export const roles = pgTable(
  'roles',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    level: integer('level').notNull().default(10),
    description: text('description').notNull().default(''),
    isSystem: boolean('is_system').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('roles_slug_idx').on(t.slug), index('roles_level_idx').on(t.level)],
);

export const adminMenus = pgTable(
  'admin_menus',
  {
    id: text('id').primaryKey(),
    parentId: text('parent_id').references((): AnyPgColumn => adminMenus.id, {
      onDelete: 'set null',
    }),
    slug: text('slug').notNull(),
    label: text('label').notNull(),
    icon: text('icon').notNull().default('circle'),
    routePath: text('route_path').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    isVisible: boolean('is_visible').notNull().default(true),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('admin_menus_slug_idx').on(t.slug),
    index('admin_menus_parent_idx').on(t.parentId),
    index('admin_menus_sort_idx').on(t.sortOrder),
  ],
);

export const roleMenuPermissions = pgTable(
  'role_menu_permissions',
  {
    id: text('id').primaryKey(),
    roleId: text('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    menuId: text('menu_id')
      .notNull()
      .references(() => adminMenus.id, { onDelete: 'cascade' }),
    canView: boolean('can_view').notNull().default(false),
    canCreate: boolean('can_create').notNull().default(false),
    canUpdate: boolean('can_update').notNull().default(false),
    canDelete: boolean('can_delete').notNull().default(false),
    canPublish: boolean('can_publish').notNull().default(false),
    canVerify: boolean('can_verify').notNull().default(false),
    canExport: boolean('can_export').notNull().default(false),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('role_menu_perm_unique_idx').on(t.roleId, t.menuId),
    index('role_menu_perm_role_idx').on(t.roleId),
    index('role_menu_perm_menu_idx').on(t.menuId),
  ],
);

export type RoleRow = typeof roles.$inferSelect;
export type AdminMenuRow = typeof adminMenus.$inferSelect;
export type RoleMenuPermissionRow = typeof roleMenuPermissions.$inferSelect;
