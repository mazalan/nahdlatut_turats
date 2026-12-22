import { describe, expect, it } from 'vitest';
import {
  assertPermission,
  canMutatePost,
  evaluateMfaStatus,
  ForbiddenError,
  hasPermission,
  isPendingContributorApproval,
  isReaderOnlyRole,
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

  it('prevents pembaca (general reader) from holding any staff/admin permission', () => {
    expect(isReaderOnlyRole('pembaca')).toBe(true);
    expect(isReaderOnlyRole('kontributor')).toBe(false);
    expect(hasPermission('pembaca', 'post:create_draft')).toBe(false);
    expect(hasPermission('pembaca', 'user:manage')).toBe(false);
    expect(hasPermission('pembaca', 'manuscript:verify')).toBe(false);
    expect(requiresMfa('pembaca')).toBe(false);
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

describe('evaluateMfaStatus (MFA enforcement, decision D6)', () => {
  const created = new Date('2026-12-01T00:00:00.000Z');
  const day = 24 * 60 * 60 * 1000;

  it('requires 2FA immediately for super_admin and admin', () => {
    for (const role of ['super_admin', 'admin'] as const) {
      expect(
        evaluateMfaStatus({ role, twoFactorEnabled: false, accountCreatedAt: created, now: created }),
      ).toEqual({ state: 'required' });
    }
  });

  it('gives editor and pustakawan a 7-day grace period, then requires 2FA', () => {
    const inGrace = evaluateMfaStatus({
      role: 'editor',
      twoFactorEnabled: false,
      accountCreatedAt: created,
      now: new Date(created.getTime() + 6 * day),
    });
    expect(inGrace).toEqual({ state: 'grace', deadline: new Date(created.getTime() + 7 * day) });

    expect(
      evaluateMfaStatus({
        role: 'pustakawan',
        twoFactorEnabled: false,
        accountCreatedAt: created,
        now: new Date(created.getTime() + 7 * day),
      }),
    ).toEqual({ state: 'required' });
  });

  it('is satisfied once 2FA is enabled and not required for other roles', () => {
    expect(
      evaluateMfaStatus({ role: 'admin', twoFactorEnabled: true, accountCreatedAt: created, now: created }),
    ).toEqual({ state: 'satisfied' });
    expect(
      evaluateMfaStatus({
        role: 'kontributor',
        twoFactorEnabled: false,
        accountCreatedAt: created,
        now: created,
      }),
    ).toEqual({ state: 'not_required' });
    expect(requiresMfa('pustakawan')).toBe(true);
    expect(requiresMfa('admin_store')).toBe(false);
  });
});

