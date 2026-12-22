'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { adminMenus, roleMenuPermissions, roles, sessions, users } from '@/db/schema';
import { requireMenuPermission, writeAuditLog } from '@/lib/dal/rbac';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';
import { canAssignRole, canManageRoleLevel } from '@/lib/rbac-tree';
import {
  adminUserUpdateSchema,
  menuCreateSchema,
  menuPermissionUpdateSchema,
  menuUpdateSchema,
  roleCreateSchema,
  roleUpdateSchema,
} from '@/lib/validators/rbac';

export interface ActionResult {
  ok: boolean;
  message: string;
}

function handleActionError(err: unknown): ActionResult {
  if (err instanceof UnauthorizedError) {
    return { ok: false, message: 'Sesi tidak valid. Silakan login terlebih dahulu.' };
  }
  if (err instanceof ForbiddenError) {
    return { ok: false, message: err.message };
  }
  return {
    ok: false,
    message: err instanceof Error ? err.message : 'Terjadi kesalahan pada server.',
  };
}

export async function createRoleAction(raw: unknown): Promise<ActionResult> {
  try {
    const actor = await requireMenuPermission('roles', 'create');
    const parsed = roleCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data role tidak valid.' };
    }
    if (!canManageRoleLevel(actor.roleLevel, parsed.data.level)) {
      throw new ForbiddenError('Tidak dapat membuat role dengan level >= level akun Anda.');
    }

    const id = `role-${randomUUID()}`;
    await db.insert(roles).values({
      id,
      slug: parsed.data.slug,
      name: parsed.data.name,
      level: parsed.data.level,
      description: parsed.data.description,
      isSystem: false,
    });

    await writeAuditLog({
      actorId: actor.userId,
      action: 'rbac.role_created',
      targetType: 'roles',
      targetId: id,
      metadata: `slug=${parsed.data.slug}, level=${parsed.data.level}`,
    });

    revalidatePath('/admin', 'layout');
    return { ok: true, message: `Role "${parsed.data.name}" berhasil dibuat.` };
  } catch (err: unknown) {
    return handleActionError(err);
  }
}

export async function updateRoleAction(raw: unknown): Promise<ActionResult> {
  try {
    const actor = await requireMenuPermission('roles', 'update');
    const parsed = roleUpdateSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data role tidak valid.' };
    }

    const [target] = await db
      .select({ id: roles.id, level: roles.level, isSystem: roles.isSystem })
      .from(roles)
      .where(eq(roles.id, parsed.data.id))
      .limit(1);

    if (!target) return { ok: false, message: 'Role tidak ditemukan.' };
    if (
      !canManageRoleLevel(actor.roleLevel, target.level) ||
      !canManageRoleLevel(actor.roleLevel, parsed.data.level)
    ) {
      throw new ForbiddenError('Tidak dapat mengubah role dengan level >= level akun Anda.');
    }

    await db
      .update(roles)
      .set({
        name: parsed.data.name,
        level: parsed.data.level,
        description: parsed.data.description,
        updatedAt: new Date(),
      })
      .where(eq(roles.id, target.id));

    await writeAuditLog({
      actorId: actor.userId,
      action: 'rbac.role_updated',
      targetType: 'roles',
      targetId: target.id,
      metadata: `name=${parsed.data.name}, level=${parsed.data.level}`,
    });

    revalidatePath('/admin', 'layout');
    return { ok: true, message: `Role "${parsed.data.name}" diperbarui.` };
  } catch (err: unknown) {
    return handleActionError(err);
  }
}

export async function deleteRoleAction(roleId: string): Promise<ActionResult> {
  try {
    const actor = await requireMenuPermission('roles', 'delete');
    const [target] = await db
      .select({ id: roles.id, name: roles.name, level: roles.level, isSystem: roles.isSystem })
      .from(roles)
      .where(eq(roles.id, roleId))
      .limit(1);

    if (!target) return { ok: false, message: 'Role tidak ditemukan.' };
    if (target.isSystem) return { ok: false, message: 'Role sistem tidak dapat dihapus.' };
    if (!canManageRoleLevel(actor.roleLevel, target.level)) {
      throw new ForbiddenError('Tidak dapat menghapus role dengan level >= level akun Anda.');
    }

    await db.delete(roles).where(eq(roles.id, target.id));
    await writeAuditLog({
      actorId: actor.userId,
      action: 'rbac.role_deleted',
      targetType: 'roles',
      targetId: target.id,
      metadata: target.name,
    });

    revalidatePath('/admin', 'layout');
    return { ok: true, message: `Role "${target.name}" dihapus.` };
  } catch (err: unknown) {
    return handleActionError(err);
  }
}

export async function upsertMenuPermissionAction(raw: unknown): Promise<ActionResult> {
  try {
    const actor = await requireMenuPermission('roles', 'update');
    const parsed = menuPermissionUpdateSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data izin tidak valid.' };
    }

    const [targetRole] = await db
      .select({ id: roles.id, level: roles.level, name: roles.name })
      .from(roles)
      .where(eq(roles.id, parsed.data.roleId))
      .limit(1);

    if (!targetRole) return { ok: false, message: 'Role tidak ditemukan.' };
    if (!canManageRoleLevel(actor.roleLevel, targetRole.level)) {
      throw new ForbiddenError('Tidak dapat mengubah izin role dengan level >= level akun Anda.');
    }

    const flags = {
      canView: parsed.data.canView,
      canCreate: parsed.data.canCreate,
      canUpdate: parsed.data.canUpdate,
      canDelete: parsed.data.canDelete,
      canPublish: parsed.data.canPublish,
      canVerify: parsed.data.canVerify,
      canExport: parsed.data.canExport,
    };

    await db
      .insert(roleMenuPermissions)
      .values({
        id: `perm-${parsed.data.roleId}-${parsed.data.menuId}`,
        roleId: parsed.data.roleId,
        menuId: parsed.data.menuId,
        ...flags,
      })
      .onConflictDoUpdate({
        target: [roleMenuPermissions.roleId, roleMenuPermissions.menuId],
        set: { ...flags, updatedAt: new Date() },
      });

    await writeAuditLog({
      actorId: actor.userId,
      action: 'rbac.permission_updated',
      targetType: 'role_menu_permissions',
      targetId: `${parsed.data.roleId}:${parsed.data.menuId}`,
      metadata: JSON.stringify(flags),
    });

    revalidatePath('/admin', 'layout');
    return { ok: true, message: `Izin menu untuk "${targetRole.name}" tersimpan.` };
  } catch (err: unknown) {
    return handleActionError(err);
  }
}

export async function createAdminMenuAction(raw: unknown): Promise<ActionResult> {
  try {
    const actor = await requireMenuPermission('menus', 'create');
    const parsed = menuCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data menu tidak valid.' };
    }

    const id = `menu-${randomUUID()}`;
    await db.insert(adminMenus).values({
      id,
      parentId: parsed.data.parentId ?? null,
      slug: parsed.data.slug,
      label: parsed.data.label,
      icon: parsed.data.icon,
      routePath: parsed.data.routePath,
      sortOrder: parsed.data.sortOrder,
      isVisible: parsed.data.isVisible,
      isActive: parsed.data.isActive,
    });

    await writeAuditLog({
      actorId: actor.userId,
      action: 'rbac.menu_created',
      targetType: 'admin_menus',
      targetId: id,
      metadata: `${parsed.data.label} (${parsed.data.routePath})`,
    });

    revalidatePath('/admin', 'layout');
    return { ok: true, message: `Menu "${parsed.data.label}" berhasil ditambahkan.` };
  } catch (err: unknown) {
    return handleActionError(err);
  }
}

export async function updateAdminMenuAction(raw: unknown): Promise<ActionResult> {
  try {
    const actor = await requireMenuPermission('menus', 'update');
    const parsed = menuUpdateSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data menu tidak valid.' };
    }
    if (parsed.data.parentId === parsed.data.id) {
      return { ok: false, message: 'Menu tidak boleh menjadi parent bagi dirinya sendiri.' };
    }

    await db
      .update(adminMenus)
      .set({
        parentId: parsed.data.parentId ?? null,
        slug: parsed.data.slug,
        label: parsed.data.label,
        icon: parsed.data.icon,
        routePath: parsed.data.routePath,
        sortOrder: parsed.data.sortOrder,
        isVisible: parsed.data.isVisible,
        isActive: parsed.data.isActive,
        updatedAt: new Date(),
      })
      .where(eq(adminMenus.id, parsed.data.id));

    await writeAuditLog({
      actorId: actor.userId,
      action: 'rbac.menu_updated',
      targetType: 'admin_menus',
      targetId: parsed.data.id,
      metadata: `${parsed.data.label} (sort=${parsed.data.sortOrder})`,
    });

    revalidatePath('/admin', 'layout');
    return { ok: true, message: `Menu "${parsed.data.label}" diperbarui.` };
  } catch (err: unknown) {
    return handleActionError(err);
  }
}

export async function deleteAdminMenuAction(menuId: string): Promise<ActionResult> {
  try {
    const actor = await requireMenuPermission('menus', 'delete');
    const [existing] = await db
      .select({ id: adminMenus.id, label: adminMenus.label })
      .from(adminMenus)
      .where(eq(adminMenus.id, menuId))
      .limit(1);

    if (!existing) return { ok: false, message: 'Menu tidak ditemukan.' };

    await db.delete(adminMenus).where(eq(adminMenus.id, existing.id));
    await writeAuditLog({
      actorId: actor.userId,
      action: 'rbac.menu_deleted',
      targetType: 'admin_menus',
      targetId: existing.id,
      metadata: existing.label,
    });

    revalidatePath('/admin', 'layout');
    return { ok: true, message: `Menu "${existing.label}" dihapus.` };
  } catch (err: unknown) {
    return handleActionError(err);
  }
}

export async function updateAdminUserAction(raw: unknown): Promise<ActionResult> {
  try {
    const actor = await requireMenuPermission('users', 'update');
    const parsed = adminUserUpdateSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data user tidak valid.' };
    }

    const [targetUser] = await db
      .select({ id: users.id, email: users.email, roleId: users.roleId, role: users.role })
      .from(users)
      .where(eq(users.id, parsed.data.userId))
      .limit(1);

    const [nextRole] = await db
      .select({ id: roles.id, slug: roles.slug, level: roles.level, name: roles.name })
      .from(roles)
      .where(eq(roles.id, parsed.data.roleId))
      .limit(1);

    if (!targetUser || !nextRole) {
      return { ok: false, message: 'User atau role tidak ditemukan.' };
    }

    const [currentRole] = await db
      .select({ level: roles.level })
      .from(roles)
      .where(
        targetUser.roleId
          ? eq(roles.id, targetUser.roleId)
          : and(eq(roles.slug, targetUser.role)),
      )
      .limit(1);

    if (!canAssignRole(actor.roleLevel, currentRole?.level ?? 10, nextRole.level)) {
      throw new ForbiddenError('Tidak diizinkan mengubah role ke level >= level akun Anda.');
    }

    const mappedEnum =
      nextRole.slug === 'super_admin' ||
      nextRole.slug === 'admin' ||
      nextRole.slug === 'editor' ||
      nextRole.slug === 'pustakawan' ||
      nextRole.slug === 'admin_store' ||
      nextRole.slug === 'kontributor' ||
      nextRole.slug === 'pembaca'
        ? nextRole.slug
        : 'pembaca';

    // Deactivation or a role change ends every existing session, so no session minted
    // under the old privileges outlives the change (including Better Auth's own endpoints,
    // which trust the 5-minute cookie cache).
    const privilegesChanged = targetUser.roleId !== nextRole.id || targetUser.role !== mappedEnum;
    const shouldRevokeSessions = !parsed.data.isActive || privilegesChanged;

    const revokedSessions = await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({
          roleId: nextRole.id,
          role: mappedEnum,
          isActive: parsed.data.isActive,
          updatedAt: new Date(),
        })
        .where(eq(users.id, targetUser.id));

      if (!shouldRevokeSessions) return 0;
      const deleted = await tx
        .delete(sessions)
        .where(eq(sessions.userId, targetUser.id))
        .returning({ id: sessions.id });
      return deleted.length;
    });

    await writeAuditLog({
      actorId: actor.userId,
      action: 'rbac.user_updated',
      targetType: 'users',
      targetId: targetUser.id,
      metadata: `role=${nextRole.slug}, active=${String(parsed.data.isActive)}, sessions_revoked=${revokedSessions}`,
    });

    revalidatePath('/admin', 'layout');
    return { ok: true, message: `User "${targetUser.email}" diperbarui ke ${nextRole.name}.` };
  } catch (err: unknown) {
    return handleActionError(err);
  }
}
