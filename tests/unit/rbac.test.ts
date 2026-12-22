import { describe, expect, it } from 'vitest';
import {
  assertPermission,
  canMutatePost,
  ForbiddenError,
  hasPermission,
  isPendingContributorApproval,
  requiresMfa,
} from '@/lib/rbac';

describe('RBAC permissions & anti-IDOR guards', () => {
  it('grants super_admin full permissions', () => {
    expect(hasPermission('super_admin', 'role:manage')).toBe(true);
    expect(hasPermission('super_admin', 'audit:read')).toBe(true);
    expect(hasPermission('super_admin', 'post:publish')).toBe(true);
  });

  it('prevents kontributor from publishing or managing users', () => {
    expect(hasPermission('kontributor', 'post:create_draft')).toBe(true);
    expect(hasPermission('kontributor', 'post:publish')).toBe(false);
    expect(hasPermission('kontributor', 'user:manage')).toBe(false);
    expect(() => assertPermission('kontributor', 'post:publish')).toThrow(ForbiddenError);
  });

  it('restricts pustakawan to ulama and manuscript operations', () => {
    expect(hasPermission('pustakawan', 'manuscript:verify')).toBe(true);
    expect(hasPermission('pustakawan', 'ulama:manage')).toBe(true);
    expect(hasPermission('pustakawan', 'store:manage')).toBe(false);
  });

  it('enforces post ownership for authors without editorial rights (anti-IDOR)', () => {
    const own = { actorUserId: 'user-1', postAuthorId: 'user-1', canEditAnyPost: false };
    expect(canMutatePost({ ...own, postStatus: 'draft' })).toBe(true);
    expect(canMutatePost({ ...own, postStatus: 'revision' })).toBe(true);
    expect(canMutatePost({ ...own, postStatus: 'published' })).toBe(false);
    expect(canMutatePost({ ...own, postStatus: 'scheduled' })).toBe(false);
    expect(
      canMutatePost({ ...own, postAuthorId: 'user-2', postStatus: 'draft' }),
    ).toBe(false);
  });

  it('lets editorial roles change any post regardless of owner or status', () => {
    expect(
      canMutatePost({
        actorUserId: 'editor-1',
        postAuthorId: 'user-2',
        postStatus: 'published',
        canEditAnyPost: true,
      }),
    ).toBe(true);
  });

  it('requires MFA for privileged editorial/admin roles', () => {
    expect(requiresMfa('super_admin')).toBe(true);
    expect(requiresMfa('admin')).toBe(true);
    expect(requiresMfa('editor')).toBe(true);
    expect(requiresMfa('kontributor')).toBe(false);
  });
});

describe('isPendingContributorApproval (self sign-up gate)', () => {
  it('treats a self-registered contributor without roleId as pending', () => {
    expect(isPendingContributorApproval('kontributor', null)).toBe(true);
  });

  it('admits an approved contributor once roleId is linked', () => {
    expect(isPendingContributorApproval('kontributor', 'role-kontributor')).toBe(false);
  });

  it('never locks out other roles created without roleId (CLI super admin, legacy rows)', () => {
    expect(isPendingContributorApproval('super_admin', null)).toBe(false);
    expect(isPendingContributorApproval('editor', null)).toBe(false);
  });
});
