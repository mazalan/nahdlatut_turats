import type { AdminMenuRecord, MenuPermissionFlags, RoleRecord } from '@/lib/rbac-tree';

export const DEFAULT_ROLES: readonly RoleRecord[] = [
  {
    id: 'role-super-admin',
    slug: 'super_admin',
    name: 'Super Admin',
    level: 100,
    description: 'Kendali penuh sistem, keamanan, AI config, menu & matriks RBAC.',
    isSystem: true,
  },
  {
    id: 'role-admin',
    slug: 'admin',
    name: 'Admin / Pengurus',
    level: 80,
    description: 'Kelola operasional harian, pengguna di bawah levelnya, dan laporan.',
    isSystem: true,
  },
  {
    id: 'role-editor',
    slug: 'editor',
    name: 'Editor / Redaksi',
    level: 60,
    description: 'Kurasi, sunting, dan publikasi artikel, berita, laman, serta resensi.',
    isSystem: true,
  },
  {
    id: 'role-pustakawan',
    slug: 'pustakawan',
    name: 'Pustakawan / Kurator',
    level: 55,
    description: 'Kelola ulama Nusantara, manuskrip, maktabah, dan inventaris kodikologi.',
    isSystem: true,
  },
  {
    id: 'role-admin-store',
    slug: 'admin_store',
    name: 'Admin Store',
    level: 50,
    description: 'Kelola katalog produk, stok, harga, dan pesanan Turats Store.',
    isSystem: true,
  },
  {
    id: 'role-kontributor',
    slug: 'kontributor',
    name: 'Kontributor',
    level: 20,
    description: 'Kirim & kelola draf pribadi tanpa izin publikasi langsung.',
    isSystem: true,
  },
  {
    id: 'role-pembaca',
    slug: 'pembaca',
    name: 'Pembaca / Anggota Umum',
    level: 10,
    description: 'Akun umum untuk bookmark, stabilo, favorit, rak unduhan offline, dan catatan baca kitab.',
    isSystem: true,
  },
];

export const DEFAULT_ADMIN_MENUS: readonly AdminMenuRecord[] = [
  // Parent Groups
  {
    id: 'menu-group-utama',
    parentId: null,
    slug: 'utama',
    label: 'Utama',
    icon: 'layout-dashboard',
    routePath: '#',
    sortOrder: 10,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'menu-dashboard',
    parentId: 'menu-group-utama',
    slug: 'dashboard',
    label: 'Dashboard Ringkasan',
    icon: 'layout-dashboard',
    routePath: '/admin',
    sortOrder: 11,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'menu-audit-logs',
    parentId: 'menu-group-utama',
    slug: 'audit-logs',
    label: 'Audit Log Keamanan',
    icon: 'shield-check',
    routePath: '/admin/audit-logs',
    sortOrder: 12,
    isVisible: true,
    isActive: true,
  },

  // CMS Group
  {
    id: 'menu-group-cms',
    parentId: null,
    slug: 'cms',
    label: 'CMS & Redaksi',
    icon: 'file-text',
    routePath: '#',
    sortOrder: 20,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'menu-posts',
    parentId: 'menu-group-cms',
    slug: 'posts',
    label: 'Artikel & Wacana',
    icon: 'file-text',
    routePath: '/admin/posts',
    sortOrder: 21,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'menu-pages',
    parentId: 'menu-group-cms',
    slug: 'pages',
    label: 'Laman Statis',
    icon: 'layers',
    routePath: '/admin/pages',
    sortOrder: 22,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'menu-media',
    parentId: 'menu-group-cms',
    slug: 'media',
    label: 'Media Library (R2)',
    icon: 'image',
    routePath: '/admin/media',
    sortOrder: 23,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'menu-categories',
    parentId: 'menu-group-cms',
    slug: 'categories',
    label: 'Kategori & Tag',
    icon: 'tag',
    routePath: '/admin/categories',
    sortOrder: 24,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'menu-contributors',
    parentId: 'menu-group-cms',
    slug: 'contributors',
    label: 'Pendaftaran Kontributor',
    icon: 'user-plus',
    routePath: '/admin/contributors',
    sortOrder: 25,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'menu-team',
    parentId: 'menu-group-cms',
    slug: 'team',
    label: 'Profil Tim',
    icon: 'users',
    routePath: '/admin/team',
    sortOrder: 26,
    isVisible: true,
    isActive: true,
  },

  // Turats Group
  {
    id: 'menu-group-turats',
    parentId: null,
    slug: 'turats',
    label: 'Khazanah & Turats',
    icon: 'book-open',
    routePath: '#',
    sortOrder: 30,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'menu-ulama',
    parentId: 'menu-group-turats',
    slug: 'ulama',
    label: 'Direktori Ulama',
    icon: 'users',
    routePath: '/admin/ulama',
    sortOrder: 31,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'menu-maktabah',
    parentId: 'menu-group-turats',
    slug: 'maktabah',
    label: 'Maktabah Kitab',
    icon: 'book-open',
    routePath: '/admin/maktabah',
    sortOrder: 32,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'menu-digitize',
    parentId: 'menu-group-turats',
    slug: 'digitize',
    label: 'Studio Digitalisasi',
    icon: 'scan-text',
    routePath: '/admin/digitize',
    sortOrder: 33,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'menu-inventaris',
    parentId: 'menu-group-turats',
    slug: 'inventaris',
    label: 'Inventarisasi Naskah',
    icon: 'scroll-text',
    routePath: '/admin/inventaris',
    sortOrder: 34,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'menu-agenda',
    parentId: 'menu-group-turats',
    slug: 'agenda',
    label: 'Agenda & Turats Center',
    icon: 'calendar-days',
    routePath: '/admin/agenda',
    sortOrder: 35,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'menu-arsip',
    parentId: 'menu-group-turats',
    slug: 'arsip',
    label: 'Brankas Arsip & Temuan',
    icon: 'folder-lock',
    routePath: '/admin/arsip',
    sortOrder: 36,
    isVisible: true,
    isActive: true,
  },

  // Store Group
  {
    id: 'menu-group-store',
    parentId: null,
    slug: 'store-group',
    label: 'Store & Niaga',
    icon: 'shopping-bag',
    routePath: '#',
    sortOrder: 40,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'menu-store-products',
    parentId: 'menu-group-store',
    slug: 'store',
    label: 'Produk Store',
    icon: 'package',
    routePath: '/admin/store',
    sortOrder: 41,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'menu-store-orders',
    parentId: 'menu-group-store',
    slug: 'orders',
    label: 'Pesanan Store',
    icon: 'shopping-bag',
    routePath: '/admin/orders',
    sortOrder: 42,
    isVisible: true,
    isActive: true,
  },

  // Access & RBAC Group
  {
    id: 'menu-group-access',
    parentId: null,
    slug: 'access-control',
    label: 'Pengguna & RBAC',
    icon: 'key-round',
    routePath: '#',
    sortOrder: 50,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'menu-users',
    parentId: 'menu-group-access',
    slug: 'users',
    label: 'Manajemen User',
    icon: 'users',
    routePath: '/admin/users',
    sortOrder: 51,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'menu-roles',
    parentId: 'menu-group-access',
    slug: 'roles',
    label: 'Role & Matriks Akses',
    icon: 'shield-check',
    routePath: '/admin/roles',
    sortOrder: 52,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'menu-menus',
    parentId: 'menu-group-access',
    slug: 'menus',
    label: 'Manajemen Menu',
    icon: 'list-tree',
    routePath: '/admin/menus',
    sortOrder: 53,
    isVisible: true,
    isActive: true,
  },

  // Settings Group
  {
    id: 'menu-group-settings',
    parentId: null,
    slug: 'settings',
    label: 'Pengaturan',
    icon: 'settings',
    routePath: '#',
    sortOrder: 60,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'menu-settings-general',
    parentId: 'menu-group-settings',
    slug: 'site-settings',
    label: 'Pengaturan Situs',
    icon: 'settings',
    routePath: '/admin/settings',
    sortOrder: 60,
    isVisible: true,
    isActive: true,
  },
  {
    id: 'menu-settings-ai',
    parentId: 'menu-group-settings',
    slug: 'settings-ai',
    label: 'Pengaturan AI',
    icon: 'sparkles',
    routePath: '/admin/settings/ai',
    sortOrder: 61,
    isVisible: true,
    isActive: true,
  },
];

const viewOnly: MenuPermissionFlags = {
  canView: true,
  canCreate: false,
  canUpdate: false,
  canDelete: false,
  canPublish: false,
  canVerify: false,
  canExport: false,
};

const full: MenuPermissionFlags = {
  canView: true,
  canCreate: true,
  canUpdate: true,
  canDelete: true,
  canPublish: true,
  canVerify: true,
  canExport: true,
};

export interface DefaultPermissionSeed {
  roleId: string;
  menuId: string;
  flags: MenuPermissionFlags;
}

export function buildDefaultPermissions(): DefaultPermissionSeed[] {
  const rows: DefaultPermissionSeed[] = [];

  for (const menu of DEFAULT_ADMIN_MENUS) {
    // Super Admin: full everywhere
    rows.push({ roleId: 'role-super-admin', menuId: menu.id, flags: full });

    // Admin: full except menu structure, site settings & AI settings
    const isSuperOnly =
      menu.id === 'menu-menus' ||
      menu.id === 'menu-settings-general' ||
      menu.id === 'menu-settings-ai';
    if (!isSuperOnly) {
      rows.push({ roleId: 'role-admin', menuId: menu.id, flags: full });
    }
  }

  // Editor: dashboard + CMS
  for (const id of [
    'menu-dashboard',
    'menu-posts',
    'menu-pages',
    'menu-media',
    'menu-categories',
    'menu-contributors',
    'menu-agenda',
    'menu-arsip',
  ]) {
    rows.push({
      roleId: 'role-editor',
      menuId: id,
      flags:
        id === 'menu-dashboard'
          ? viewOnly
          : id === 'menu-arsip'
            ? {
                canView: true,
                canCreate: true,
                canUpdate: true,
                canDelete: false,
                canPublish: false,
                canVerify: true,
                canExport: true,
              }
            : full,
    });
  }

  // Pustakawan: dashboard + Turats
  for (const id of [
    'menu-dashboard',
    'menu-ulama',
    'menu-maktabah',
    'menu-digitize',
    'menu-inventaris',
    'menu-agenda',
    'menu-arsip',
  ]) {
    rows.push({
      roleId: 'role-pustakawan',
      menuId: id,
      flags: id === 'menu-dashboard' ? viewOnly : full,
    });
  }

  // Admin Store: dashboard + products + orders
  rows.push({ roleId: 'role-admin-store', menuId: 'menu-dashboard', flags: viewOnly });
  rows.push({ roleId: 'role-admin-store', menuId: 'menu-store-products', flags: full });
  rows.push({ roleId: 'role-admin-store', menuId: 'menu-store-orders', flags: full });
  rows.push({
    roleId: 'role-admin-store',
    menuId: 'menu-arsip',
    flags: {
      canView: true,
      canCreate: true,
      canUpdate: true,
      canDelete: false,
      canPublish: false,
      canVerify: false,
      canExport: false,
    },
  });

  // Kontributor: dashboard + posts draft + arsip pribadi (private by default)
  rows.push({ roleId: 'role-kontributor', menuId: 'menu-dashboard', flags: viewOnly });
  rows.push({
    roleId: 'role-kontributor',
    menuId: 'menu-posts',
    flags: {
      canView: true,
      canCreate: true,
      canUpdate: true,
      canDelete: false,
      canPublish: false,
      canVerify: false,
      canExport: false,
    },
  });
  rows.push({
    roleId: 'role-kontributor',
    menuId: 'menu-arsip',
    flags: {
      canView: true,
      canCreate: true,
      canUpdate: true,
      canDelete: true,
      canPublish: false,
      canVerify: false,
      canExport: false,
    },
  });

  return rows;
}
