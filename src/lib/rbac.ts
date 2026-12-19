export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'editor'
  | 'pustakawan'
  | 'admin_store'
  | 'kontributor';

export type Permission =
  | 'user:manage'
  | 'role:manage'
  | 'audit:read'
  | 'post:create_draft'
  | 'post:edit_own'
  | 'post:edit_any'
  | 'post:publish'
  | 'ulama:manage'
  | 'manuscript:manage'
  | 'manuscript:verify'
  | 'store:manage'
  | 'order:update'
  | 'contributor:review';

const ROLE_PERMISSIONS: Readonly<Record<UserRole, readonly Permission[]>> = {
  super_admin: [
    'user:manage',
    'role:manage',
    'audit:read',
    'post:create_draft',
    'post:edit_own',
    'post:edit_any',
    'post:publish',
    'ulama:manage',
    'manuscript:manage',
    'manuscript:verify',
    'store:manage',
    'order:update',
    'contributor:review',
  ],
  admin: [
    'user:manage',
    'audit:read',
    'post:create_draft',
    'post:edit_own',
    'post:edit_any',
    'post:publish',
    'ulama:manage',
    'manuscript:manage',
    'manuscript:verify',
    'store:manage',
    'order:update',
    'contributor:review',
  ],
  editor: [
    'post:create_draft',
    'post:edit_own',
    'post:edit_any',
    'post:publish',
    'contributor:review',
  ],
  pustakawan: ['ulama:manage', 'manuscript:manage', 'manuscript:verify'],
  admin_store: ['store:manage', 'order:update'],
  kontributor: ['post:create_draft', 'post:edit_own'],
};

const ADMIN_MFA_ROLES: ReadonlySet<UserRole> = new Set<UserRole>([
  'super_admin',
  'admin',
  'editor',
]);

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function requiresMfa(role: UserRole): boolean {
  return ADMIN_MFA_ROLES.has(role);
}

export function canEditPost(
  role: UserRole,
  actorUserId: string,
  postAuthorId: string,
): boolean {
  if (hasPermission(role, 'post:edit_any')) {
    return true;
  }
  return hasPermission(role, 'post:edit_own') && actorUserId === postAuthorId;
}

export class ForbiddenError extends Error {
  constructor(message = 'Forbidden: insufficient permissions') {
    super(message);
    this.name = 'ForbiddenError';
  }
}

export class UnauthorizedError extends Error {
  constructor(message = 'Unauthorized: authentication required') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

export function assertPermission(role: UserRole, permission: Permission): void {
  if (!hasPermission(role, permission)) {
    throw new ForbiddenError(`Missing permission: ${permission}`);
  }
}
