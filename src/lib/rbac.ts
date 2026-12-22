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

/**
 * Public sign-up creates users with the DB default role `kontributor` and no `roleId`.
 * They only gain admin access once an admin approves their contributor application,
 * which links `roleId` (see `modules-actions.ts`). Until then they are pending.
 */
export function isPendingContributorApproval(role: UserRole, roleId: string | null): boolean {
  return role === 'kontributor' && roleId === null;
}

export function requiresMfa(role: UserRole): boolean {
  return ADMIN_MFA_ROLES.has(role);
}

export type PostStatus = 'draft' | 'review' | 'revision' | 'scheduled' | 'published';

/** Statuses in which an author may still change their own post without editorial rights. */
const OWNER_EDITABLE_POST_STATUSES: ReadonlySet<PostStatus> = new Set<PostStatus>([
  'draft',
  'review',
  'revision',
]);

/**
 * Ownership policy for updating or deleting an existing post (anti-IDOR).
 * `canEditAnyPost` comes from the dynamic RBAC matrix (publish right on the posts menu).
 */
export function canMutatePost(input: {
  actorUserId: string;
  postAuthorId: string;
  postStatus: PostStatus;
  canEditAnyPost: boolean;
}): boolean {
  if (input.canEditAnyPost) {
    return true;
  }
  return (
    input.actorUserId === input.postAuthorId && OWNER_EDITABLE_POST_STATUSES.has(input.postStatus)
  );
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
