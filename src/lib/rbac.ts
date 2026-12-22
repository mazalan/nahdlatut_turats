export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'editor'
  | 'pustakawan'
  | 'admin_store'
  | 'kontributor'
  | 'pembaca';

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
  pembaca: [],
};

/**
 * Roles that must use TOTP 2FA, with the grace period (days after account creation)
 * before admin access is restricted to enabling it. Decision D6, 2026-12-22.
 */
const MFA_GRACE_DAYS_BY_ROLE: ReadonlyMap<UserRole, number> = new Map<UserRole, number>([
  ['super_admin', 0],
  ['admin', 0],
  ['editor', 7],
  ['pustakawan', 7],
]);

const DAY_MS = 24 * 60 * 60 * 1000;

export type MfaStatus =
  | { state: 'satisfied' }
  | { state: 'not_required' }
  | { state: 'grace'; deadline: Date }
  | { state: 'required' };

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function isReaderOnlyRole(role: UserRole): boolean {
  return role === 'pembaca';
}

/**
 * Legacy self-registered contributors with no linked `roleId` remain pending
 * until an admin approves their contributor application.
 * General reader accounts (`pembaca`) never enter `/admin` either.
 */
export function isPendingContributorApproval(role: UserRole, roleId: string | null): boolean {
  return role === 'kontributor' && roleId === null;
}

export function requiresMfa(role: UserRole): boolean {
  return MFA_GRACE_DAYS_BY_ROLE.has(role);
}

export function evaluateMfaStatus(input: {
  role: UserRole;
  twoFactorEnabled: boolean;
  accountCreatedAt: Date;
  now: Date;
}): MfaStatus {
  const graceDays = MFA_GRACE_DAYS_BY_ROLE.get(input.role);
  if (graceDays === undefined) return { state: 'not_required' };
  if (input.twoFactorEnabled) return { state: 'satisfied' };

  const deadline = new Date(input.accountCreatedAt.getTime() + graceDays * DAY_MS);
  return input.now < deadline ? { state: 'grace', deadline } : { state: 'required' };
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

/** Thrown when a role that must use 2FA tries to act before enabling it. */
export class MfaRequiredError extends ForbiddenError {
  constructor(
    message = 'Aktifkan MFA/2FA (TOTP) di halaman Profil & Keamanan sebelum melanjutkan.',
  ) {
    super(message);
    this.name = 'MfaRequiredError';
  }
}

export function assertPermission(role: UserRole, permission: Permission): void {
  if (!hasPermission(role, permission)) {
    throw new ForbiddenError(`Missing permission: ${permission}`);
  }
}
