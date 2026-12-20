import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from './schema';
import {
  buildDefaultPermissions,
  DEFAULT_ADMIN_MENUS,
  DEFAULT_ROLES,
} from '../lib/data/rbac-defaults';

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set in environment');
  }

  const pool = new Pool({ connectionString });
  const db = drizzle(pool, { schema });

  try {
    console.log('Seeding roles...');
    for (const role of DEFAULT_ROLES) {
      await db
        .insert(schema.roles)
        .values({
          id: role.id,
          slug: role.slug,
          name: role.name,
          level: role.level,
          description: role.description,
          isSystem: role.isSystem,
        })
        .onConflictDoUpdate({
          target: schema.roles.id,
          set: {
            name: role.name,
            level: role.level,
            description: role.description,
            isSystem: role.isSystem,
            updatedAt: new Date(),
          },
        });
    }

    console.log('Seeding parent/child admin_menus...');
    // Insert parents first, then children to satisfy self-FK constraint cleanly.
    const parents = DEFAULT_ADMIN_MENUS.filter((m) => m.parentId === null);
    const children = DEFAULT_ADMIN_MENUS.filter((m) => m.parentId !== null);

    for (const menu of [...parents, ...children]) {
      await db
        .insert(schema.adminMenus)
        .values({
          id: menu.id,
          parentId: menu.parentId,
          slug: menu.slug,
          label: menu.label,
          icon: menu.icon,
          routePath: menu.routePath,
          sortOrder: menu.sortOrder,
          isVisible: menu.isVisible,
          isActive: menu.isActive,
        })
        .onConflictDoUpdate({
          target: schema.adminMenus.id,
          set: {
            parentId: menu.parentId,
            label: menu.label,
            icon: menu.icon,
            routePath: menu.routePath,
            sortOrder: menu.sortOrder,
            isVisible: menu.isVisible,
            isActive: menu.isActive,
            updatedAt: new Date(),
          },
        });
    }

    console.log('Seeding role_menu_permissions...');
    const perms = buildDefaultPermissions();
    for (const p of perms) {
      const id = `perm-${p.roleId}-${p.menuId}`;
      await db
        .insert(schema.roleMenuPermissions)
        .values({
          id,
          roleId: p.roleId,
          menuId: p.menuId,
          ...p.flags,
        })
        .onConflictDoUpdate({
          target: [schema.roleMenuPermissions.roleId, schema.roleMenuPermissions.menuId],
          set: {
            ...p.flags,
            updatedAt: new Date(),
          },
        });
    }

    console.log(
      `Seed selesai: ${DEFAULT_ROLES.length} roles, ${DEFAULT_ADMIN_MENUS.length} menus, ${perms.length} permissions.`,
    );
  } finally {
    await pool.end();
  }
}

void main().catch((err: unknown) => {
  console.error('Seed gagal:', err);
  process.exit(1);
});
