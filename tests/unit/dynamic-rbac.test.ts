import { describe, expect, it } from 'vitest';
import {
  buildDefaultPermissions,
  DEFAULT_ADMIN_MENUS,
  DEFAULT_ROLES,
} from '@/lib/data/rbac-defaults';
import {
  buildMenuTree,
  canAssignRole,
  canManageRoleLevel,
  flattenMenuTree,
  hasMenuAction,
  type AdminMenuRecord,
  type MenuPermissionFlags,
} from '@/lib/rbac-tree';
import {
  adminUserUpdateSchema,
  menuCreateSchema,
  roleCreateSchema,
} from '@/lib/validators/rbac';

const SAMPLE_MENUS: readonly AdminMenuRecord[] = [
  {
    id: 'p1',
    parentId: null,
    slug: 'cms',
    label: 'CMS',
    icon: 'file-text',
    routePath: '#',
    sortOrder: 20,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'c1',
    parentId: 'p1',
    slug: 'posts',
    label: 'Artikel',
    icon: 'file-text',
    routePath: '/admin/posts',
    sortOrder: 21,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'c2',
    parentId: 'p1',
    slug: 'menus',
    label: 'Menu',
    icon: 'list-tree',
    routePath: '/admin/menus',
    sortOrder: 22,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'p2',
    parentId: null,
    slug: 'hidden-group',
    label: 'Hidden',
    icon: 'circle',
    routePath: '#',
    sortOrder: 30,
    isVisible: false,
    isActive: true,
  },
];

describe('Dynamic RBAC hierarchy & anti privilege escalation', () => {
  it('allows super_admin (100) to manage any role level', () => {
    expect(canManageRoleLevel(100, 100)).toBe(true);
    expect(canManageRoleLevel(100, 80)).toBe(true);
    expect(canManageRoleLevel(100, 1)).toBe(true);
  });

  it('blocks lower admins from managing equal or higher levels', () => {
    expect(canManageRoleLevel(80, 60)).toBe(true);
    expect(canManageRoleLevel(80, 80)).toBe(false);
    expect(canManageRoleLevel(80, 100)).toBe(false);
    expect(canAssignRole(80, 60, 100)).toBe(false);
    expect(canAssignRole(80, 80, 20)).toBe(false);
    expect(canAssignRole(80, 20, 60)).toBe(true);
  });
});

describe('Admin menu tree builder & permission pruning', () => {
  it('builds parent/child tree and prunes unpermitted menus', () => {
    const perms = new Map<string, MenuPermissionFlags>([
      [
        'c1',
        {
          canView: true,
          canCreate: true,
          canUpdate: true,
          canDelete: false,
          canPublish: false,
          canVerify: false,
          canExport: false,
        },
      ],
    ]);

    const tree = buildMenuTree(SAMPLE_MENUS, perms);
    expect(tree).toHaveLength(1);
    expect(tree[0]?.slug).toBe('cms');
    expect(tree[0]?.children).toHaveLength(1);
    expect(tree[0]?.children[0]?.slug).toBe('posts');
    expect(hasMenuAction(tree[0]?.children[0]?.permissions, 'create')).toBe(true);
    expect(hasMenuAction(tree[0]?.children[0]?.permissions, 'publish')).toBe(false);

    const flat = flattenMenuTree(tree);
    expect(flat.map((x) => `${x.depth}:${x.menu.slug}`)).toEqual(['0:cms', '1:posts']);
  });

  it('keeps hidden items only when includeHidden is true', () => {
    const tree = buildMenuTree(SAMPLE_MENUS, new Map(), {
      bypassPermission: true,
      includeHidden: true,
    });
    expect(tree.map((m) => m.slug)).toEqual(['cms', 'hidden-group']);
  });
});

describe('RBAC Zod validators & defaults', () => {
  it('rejects unsafe menu route paths', () => {
    expect(() =>
      menuCreateSchema.parse({
        slug: 'evil',
        label: 'Evil',
        routePath: 'javascript:alert(1)',
      }),
    ).toThrow();

    expect(() =>
      menuCreateSchema.parse({
        slug: 'escape',
        label: 'Escape',
        routePath: '/admin/../etc/passwd',
      }),
    ).toThrow();

    const ok = menuCreateSchema.parse({
      slug: 'maktabah',
      label: 'Maktabah',
      routePath: '/admin/maktabah',
    });
    expect(ok.routePath).toBe('/admin/maktabah');
  });

  it('validates role level range and user update payload', () => {
    expect(() =>
      roleCreateSchema.parse({ slug: 'god', name: 'God', level: 999 }),
    ).toThrow();
    expect(
      adminUserUpdateSchema.parse({ userId: 'u1', roleId: 'role-editor', isActive: true }),
    ).toEqual({ userId: 'u1', roleId: 'role-editor', isActive: true });
  });

  it('ships valid default roles, menus, and permissions referencing real IDs', () => {
    const roleIds = new Set(DEFAULT_ROLES.map((r) => r.id));
    const menuIds = new Set(DEFAULT_ADMIN_MENUS.map((m) => m.id));
    const perms = buildDefaultPermissions();

    expect(perms.length).toBeGreaterThan(20);
    for (const p of perms) {
      expect(roleIds.has(p.roleId)).toBe(true);
      expect(menuIds.has(p.menuId)).toBe(true);
    }
  });
});
