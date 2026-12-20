export type MenuAction =
  | 'view'
  | 'create'
  | 'update'
  | 'delete'
  | 'publish'
  | 'verify'
  | 'export';

export interface RoleRecord {
  id: string;
  slug: string;
  name: string;
  level: number;
  description: string;
  isSystem: boolean;
}

export interface AdminMenuRecord {
  id: string;
  parentId: string | null;
  slug: string;
  label: string;
  icon: string;
  routePath: string;
  sortOrder: number;
  isVisible: boolean;
  isActive: boolean;
}

export interface MenuPermissionFlags {
  canView: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canPublish: boolean;
  canVerify: boolean;
  canExport: boolean;
}

export interface RoleMenuPermissionRecord extends MenuPermissionFlags {
  roleId: string;
  menuId: string;
}

export interface AdminMenuTreeNode extends AdminMenuRecord {
  children: AdminMenuTreeNode[];
  permissions: MenuPermissionFlags;
}

export const EMPTY_PERMISSIONS: Readonly<MenuPermissionFlags> = {
  canView: false,
  canCreate: false,
  canUpdate: false,
  canDelete: false,
  canPublish: false,
  canVerify: false,
  canExport: false,
};

export const FULL_PERMISSIONS: Readonly<MenuPermissionFlags> = {
  canView: true,
  canCreate: true,
  canUpdate: true,
  canDelete: true,
  canPublish: true,
  canVerify: true,
  canExport: true,
};

/**
 * Anti privilege escalation rule:
 * - Only super_admin (level >= 100) can manage level 100 roles or equal-level peers.
 * - Lower admins can ONLY manage roles strictly below their own level (actorLevel > targetLevel).
 */
export function canManageRoleLevel(actorLevel: number, targetLevel: number): boolean {
  if (actorLevel < 1 || targetLevel < 1) {
    return false;
  }
  if (actorLevel >= 100) {
    return true;
  }
  return actorLevel > targetLevel;
}

export function canAssignRole(
  actorLevel: number,
  currentTargetLevel: number,
  nextRoleLevel: number,
): boolean {
  return (
    canManageRoleLevel(actorLevel, currentTargetLevel) &&
    canManageRoleLevel(actorLevel, nextRoleLevel)
  );
}

export function hasMenuAction(
  flags: MenuPermissionFlags | undefined,
  action: MenuAction,
): boolean {
  if (!flags) {
    return false;
  }
  switch (action) {
    case 'view':
      return flags.canView;
    case 'create':
      return flags.canCreate;
    case 'update':
      return flags.canUpdate;
    case 'delete':
      return flags.canDelete;
    case 'publish':
      return flags.canPublish;
    case 'verify':
      return flags.canVerify;
    case 'export':
      return flags.canExport;
  }
}

export function buildMenuTree(
  menus: readonly AdminMenuRecord[],
  permissionsByMenuId: ReadonlyMap<string, MenuPermissionFlags>,
  options?: { includeHidden?: boolean; includeInactive?: boolean; bypassPermission?: boolean },
): AdminMenuTreeNode[] {
  const includeHidden = options?.includeHidden ?? false;
  const includeInactive = options?.includeInactive ?? false;
  const bypassPermission = options?.bypassPermission ?? false;

  const eligible = menus.filter((m) => {
    if (!includeInactive && !m.isActive) return false;
    if (!includeHidden && !m.isVisible) return false;
    return true;
  });

  const sorted = [...eligible].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.label.localeCompare(b.label);
  });

  const nodeMap = new Map<string, AdminMenuTreeNode>();
  for (const menu of sorted) {
    const perms = bypassPermission
      ? { ...FULL_PERMISSIONS }
      : (permissionsByMenuId.get(menu.id) ?? { ...EMPTY_PERMISSIONS });
    nodeMap.set(menu.id, {
      ...menu,
      children: [],
      permissions: perms,
    });
  }

  const roots: AdminMenuTreeNode[] = [];
  for (const menu of sorted) {
    const node = nodeMap.get(menu.id);
    if (!node) continue;
    if (menu.parentId && nodeMap.has(menu.parentId)) {
      nodeMap.get(menu.parentId)?.children.push(node);
    } else {
      roots.push(node);
    }
  }

  if (bypassPermission) {
    return roots;
  }

  const pruneByView = (nodes: AdminMenuTreeNode[]): AdminMenuTreeNode[] => {
    const visible: AdminMenuTreeNode[] = [];
    for (const node of nodes) {
      node.children = pruneByView(node.children);
      if (node.permissions.canView || node.children.length > 0) {
        visible.push(node);
      }
    }
    return visible;
  };

  return pruneByView(roots);
}

export function flattenMenuTree(
  nodes: readonly AdminMenuTreeNode[],
  depth = 0,
): { menu: AdminMenuTreeNode; depth: number }[] {
  const result: { menu: AdminMenuTreeNode; depth: number }[] = [];
  for (const node of nodes) {
    result.push({ menu: node, depth });
    if (node.children.length > 0) {
      result.push(...flattenMenuTree(node.children, depth + 1));
    }
  }
  return result;
}
