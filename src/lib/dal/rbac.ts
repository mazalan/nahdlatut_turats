import 'server-only';
import { randomUUID } from 'node:crypto';
import { and, asc, count, desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { adminMenus, auditLogs, roleMenuPermissions, roles, users } from '@/db/schema';
import {
  buildDefaultPermissions,
  DEFAULT_ADMIN_MENUS,
  DEFAULT_ROLES,
} from '@/lib/data/rbac-defaults';
import { getSessionOrNull, type VerifiedSession } from '@/lib/dal/auth';
import { ForbiddenError, isPendingContributorApproval, UnauthorizedError } from '@/lib/rbac';
import {
  buildMenuTree,
  hasMenuAction,
  type AdminMenuRecord,
  type AdminMenuTreeNode,
  type MenuAction,
  type MenuPermissionFlags,
  type RoleMenuPermissionRecord,
  type RoleRecord,
} from '@/lib/rbac-tree';

export interface AdminUserSummary {
  id: string;
  name: string;
  email: string;
  roleSlug: string;
  roleId: string | null;
  roleName: string;
  roleLevel: number;
  twoFactorEnabled: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface AuditLogSummary {
  id: string;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string | null;
  metadata: string | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface RbacWorkspaceData {
  source: 'database' | 'fallback';
  roles: RoleRecord[];
  menus: AdminMenuRecord[];
  menuTree: AdminMenuTreeNode[];
  permissions: RoleMenuPermissionRecord[];
}

export interface AuthenticatedAdminContext extends VerifiedSession {
  roleId: string | null;
  roleLevel: number;
  roleName: string;
}

const DEFAULT_LEVEL_BY_SLUG: Readonly<Record<string, number>> = {
  super_admin: 100,
  admin: 80,
  editor: 60,
  pustakawan: 55,
  admin_store: 50,
  kontributor: 20,
};

function buildFallbackRbacData(
  roleSlug = 'super_admin',
  options?: { bypassPermission?: boolean },
): RbacWorkspaceData {
  const roleList = [...DEFAULT_ROLES];
  const menuList = [...DEFAULT_ADMIN_MENUS];
  const perms = buildDefaultPermissions().map((p) => ({
    roleId: p.roleId,
    menuId: p.menuId,
    ...p.flags,
  }));

  const targetRole = roleList.find((r) => r.slug === roleSlug) ?? roleList[0];
  const permMap = new Map<string, MenuPermissionFlags>();
  for (const row of perms) {
    if (targetRole && row.roleId === targetRole.id) {
      permMap.set(row.menuId, {
        canView: row.canView,
        canCreate: row.canCreate,
        canUpdate: row.canUpdate,
        canDelete: row.canDelete,
        canPublish: row.canPublish,
        canVerify: row.canVerify,
        canExport: row.canExport,
      });
    }
  }

  return {
    source: 'fallback',
    roles: roleList,
    menus: menuList,
    menuTree: buildMenuTree(menuList, permMap, {
      bypassPermission: options?.bypassPermission ?? roleSlug === 'super_admin',
    }),
    permissions: perms,
  };
}

export async function getAdminContextOrNull(): Promise<AuthenticatedAdminContext | null> {
  try {
    const session = await getSessionOrNull();
    if (!session) return null;

    const [userRow] = await db
      .select({
        userRoleId: users.roleId,
        userRoleSlug: users.role,
      })
      .from(users)
      .where(eq(users.id, session.userId))
      .limit(1);

    // Self-registered contributors get no admin access until an admin approves them.
    if (!userRow || isPendingContributorApproval(userRow.userRoleSlug, userRow.userRoleId)) {
      return null;
    }

    const [roleRow] = await db
      .select({
        roleId: roles.id,
        roleSlug: roles.slug,
        roleLevel: roles.level,
        roleName: roles.name,
      })
      .from(roles)
      .where(
        userRow?.userRoleId
          ? eq(roles.id, userRow.userRoleId)
          : eq(roles.slug, userRow?.userRoleSlug ?? session.role),
      )
      .limit(1);

    return {
      ...session,
      roleId: roleRow?.roleId ?? null,
      roleLevel: roleRow?.roleLevel ?? (DEFAULT_LEVEL_BY_SLUG[session.role] ?? 10),
      roleName: roleRow?.roleName ?? session.role,
    };
  } catch {
    return null;
  }
}

export async function requireMenuPermission(
  menuSlug: string,
  action: MenuAction,
): Promise<AuthenticatedAdminContext> {
  const ctx = await getAdminContextOrNull();
  if (!ctx) {
    throw new UnauthorizedError();
  }

  if (!(await hasMenuPermission(ctx, menuSlug, action))) {
    throw new ForbiddenError(`Akses ditolak untuk menu "${menuSlug}" (${action})`);
  }

  return ctx;
}

/**
 * Non-throwing check of one menu action for an already-resolved admin context
 * (e.g. deciding "edit any post" after `requireMenuPermission` admitted the actor).
 */
export async function hasMenuPermission(
  ctx: AuthenticatedAdminContext,
  menuSlug: string,
  action: MenuAction,
): Promise<boolean> {
  // Super Admin (level 100) always has full access as fail-safe against self-lockout.
  if (ctx.roleLevel >= 100 || ctx.role === 'super_admin') {
    return true;
  }

  const [permRow] = await db
    .select({
      canView: roleMenuPermissions.canView,
      canCreate: roleMenuPermissions.canCreate,
      canUpdate: roleMenuPermissions.canUpdate,
      canDelete: roleMenuPermissions.canDelete,
      canPublish: roleMenuPermissions.canPublish,
      canVerify: roleMenuPermissions.canVerify,
      canExport: roleMenuPermissions.canExport,
    })
    .from(roleMenuPermissions)
    .innerJoin(adminMenus, eq(roleMenuPermissions.menuId, adminMenus.id))
    .innerJoin(roles, eq(roleMenuPermissions.roleId, roles.id))
    .where(
      and(
        ctx.roleId ? eq(roles.id, ctx.roleId) : eq(roles.slug, ctx.role),
        eq(adminMenus.slug, menuSlug),
      ),
    )
    .limit(1);

  return hasMenuAction(permRow, action);
}

/**
 * Safely returns total registered user count (used to lock `/setup` permanently
 * once the first Super Admin exists). Returns `null` if DB is unreachable.
 */
export async function countTotalUsers(): Promise<number | null> {
  try {
    const [row] = await db.select({ total: count() }).from(users);
    return Number(row?.total ?? 0);
  } catch {
    return null;
  }
}

/**
 * Non-throwing RBAC view check for Server Component admin pages.
 */
export async function checkMenuPageAccess(
  menuSlug: string,
): Promise<{ status: 'unauthenticated' } | { status: 'forbidden'; ctx: AuthenticatedAdminContext } | { status: 'allowed'; ctx: AuthenticatedAdminContext }> {
  const ctx = await getAdminContextOrNull();
  if (!ctx) return { status: 'unauthenticated' };
  if (ctx.roleLevel >= 100 || ctx.role === 'super_admin') {
    return { status: 'allowed', ctx };
  }
  try {
    await requireMenuPermission(menuSlug, 'view');
    return { status: 'allowed', ctx };
  } catch {
    return { status: 'forbidden', ctx };
  }
}

export async function getRbacWorkspaceData(roleSlug?: string): Promise<RbacWorkspaceData> {
  try {
    const [dbRoles, dbMenus, dbPerms] = await Promise.all([
      db
        .select({
          id: roles.id,
          slug: roles.slug,
          name: roles.name,
          level: roles.level,
          description: roles.description,
          isSystem: roles.isSystem,
        })
        .from(roles)
        .orderBy(desc(roles.level), asc(roles.name)),
      db
        .select({
          id: adminMenus.id,
          parentId: adminMenus.parentId,
          slug: adminMenus.slug,
          label: adminMenus.label,
          icon: adminMenus.icon,
          routePath: adminMenus.routePath,
          sortOrder: adminMenus.sortOrder,
          isVisible: adminMenus.isVisible,
          isActive: adminMenus.isActive,
        })
        .from(adminMenus)
        .orderBy(asc(adminMenus.sortOrder), asc(adminMenus.label)),
      db
        .select({
          roleId: roleMenuPermissions.roleId,
          menuId: roleMenuPermissions.menuId,
          canView: roleMenuPermissions.canView,
          canCreate: roleMenuPermissions.canCreate,
          canUpdate: roleMenuPermissions.canUpdate,
          canDelete: roleMenuPermissions.canDelete,
          canPublish: roleMenuPermissions.canPublish,
          canVerify: roleMenuPermissions.canVerify,
          canExport: roleMenuPermissions.canExport,
        })
        .from(roleMenuPermissions),
    ]);

    if (dbRoles.length === 0 || dbMenus.length === 0) {
      return buildFallbackRbacData(roleSlug);
    }

    const activeSlug = roleSlug ?? 'super_admin';
    const activeRole = dbRoles.find((r) => r.slug === activeSlug) ?? dbRoles[0];
    const permMap = new Map<string, MenuPermissionFlags>();
    for (const row of dbPerms) {
      if (activeRole && row.roleId === activeRole.id) {
        permMap.set(row.menuId, {
          canView: row.canView,
          canCreate: row.canCreate,
          canUpdate: row.canUpdate,
          canDelete: row.canDelete,
          canPublish: row.canPublish,
          canVerify: row.canVerify,
          canExport: row.canExport,
        });
      }
    }

    return {
      source: 'database',
      roles: dbRoles,
      menus: dbMenus,
      menuTree: buildMenuTree(dbMenus, permMap, {
        bypassPermission: (activeRole?.level ?? 0) >= 100,
      }),
      permissions: dbPerms,
    };
  } catch {
    return buildFallbackRbacData(roleSlug);
  }
}

export async function getAdminUsers(limit = 50): Promise<{
  source: 'database' | 'fallback';
  users: AdminUserSummary[];
}> {
  try {
    const rows = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        roleSlug: users.role,
        roleId: users.roleId,
        roleName: roles.name,
        roleLevel: roles.level,
        twoFactorEnabled: users.twoFactorEnabled,
        isActive: users.isActive,
        createdAt: users.createdAt,
      })
      .from(users)
      .leftJoin(roles, eq(users.roleId, roles.id))
      .orderBy(desc(users.createdAt))
      .limit(limit);

    if (rows.length === 0) {
      return { source: 'database', users: [] };
    }

    return {
      source: 'database',
      users: rows.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        roleSlug: r.roleSlug,
        roleId: r.roleId,
        roleName: r.roleName ?? r.roleSlug,
        roleLevel: r.roleLevel ?? (DEFAULT_LEVEL_BY_SLUG[r.roleSlug] ?? 10),
        twoFactorEnabled: r.twoFactorEnabled,
        isActive: r.isActive,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  } catch {
    return {
      source: 'fallback',
      users: [
        {
          id: 'demo-1',
          name: 'Dr. KH. Ahmad Fauzi',
          email: 'fauzi@nahdlatutturats.id',
          roleSlug: 'super_admin',
          roleId: 'role-super-admin',
          roleName: 'Super Admin',
          roleLevel: 100,
          twoFactorEnabled: true,
          isActive: true,
          createdAt: '2026-12-01T00:00:00.000Z',
        },
        {
          id: 'demo-2',
          name: 'Nyai Hindun Anisah',
          email: 'hindun@nahdlatutturats.id',
          roleSlug: 'editor',
          roleId: 'role-editor',
          roleName: 'Editor / Redaksi',
          roleLevel: 60,
          twoFactorEnabled: true,
          isActive: true,
          createdAt: '2026-12-03T00:00:00.000Z',
        },
        {
          id: 'demo-3',
          name: 'Ust. Muhammad Hamdan',
          email: 'hamdan@nahdlatutturats.id',
          roleSlug: 'pustakawan',
          roleId: 'role-pustakawan',
          roleName: 'Pustakawan / Kurator',
          roleLevel: 55,
          twoFactorEnabled: true,
          isActive: true,
          createdAt: '2026-12-05T00:00:00.000Z',
        },
        {
          id: 'demo-4',
          name: 'Rizky Hidayat',
          email: 'store@nahdlatutturats.id',
          roleSlug: 'admin_store',
          roleId: 'role-admin-store',
          roleName: 'Admin Store',
          roleLevel: 50,
          twoFactorEnabled: false,
          isActive: true,
          createdAt: '2026-12-08T00:00:00.000Z',
        },
      ],
    };
  }
}

export async function getRecentAuditLogs(limit = 40): Promise<{
  source: 'database' | 'fallback';
  logs: AuditLogSummary[];
}> {
  try {
    const rows = await db
      .select({
        id: auditLogs.id,
        actorName: users.name,
        action: auditLogs.action,
        targetType: auditLogs.targetType,
        targetId: auditLogs.targetId,
        metadata: auditLogs.metadata,
        ipAddress: auditLogs.ipAddress,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.actorId, users.id))
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit);

    return {
      source: 'database',
      logs: rows.map((r) => ({
        id: r.id,
        actorName: r.actorName ?? 'Sistem',
        action: r.action,
        targetType: r.targetType,
        targetId: r.targetId,
        metadata: r.metadata,
        ipAddress: r.ipAddress,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  } catch {
    return {
      source: 'fallback',
      logs: [
        {
          id: 'log-demo-1',
          actorName: 'Dr. KH. Ahmad Fauzi',
          action: 'auth.login_mfa_verified',
          targetType: 'session',
          targetId: 'sess-001',
          metadata: 'TOTP berhasil diverifikasi',
          ipAddress: '103.120.xx.xx',
          createdAt: '2026-12-20T07:45:00.000Z',
        },
        {
          id: 'log-demo-2',
          actorName: 'Dr. KH. Ahmad Fauzi',
          action: 'rbac.permission_updated',
          targetType: 'role_menu_permissions',
          targetId: 'role-editor',
          metadata: 'Mengaktifkan canPublish pada menu posts',
          ipAddress: '103.120.xx.xx',
          createdAt: '2026-12-19T21:10:00.000Z',
        },
        {
          id: 'log-demo-3',
          actorName: 'Sistem',
          action: 'security.rate_limit_blocked',
          targetType: 'auth',
          targetId: null,
          metadata: '12 percobaan brute-force diblokir',
          ipAddress: '185.220.xx.xx',
          createdAt: '2026-12-19T17:03:00.000Z',
        },
      ],
    };
  }
}

export async function writeAuditLog(input: {
  actorId: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<void> {
  await db.insert(auditLogs).values({
    id: randomUUID(),
    actorId: input.actorId,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId ?? null,
    metadata: input.metadata ?? null,
    ipAddress: input.ipAddress ?? null,
    userAgent: input.userAgent ?? null,
  });
}
