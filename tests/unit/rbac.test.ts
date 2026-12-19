import { describe, expect, it } from 'vitest';
import {
  assertPermission,
  canEditPost,
  ForbiddenError,
  hasPermission,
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

  it('enforces post ownership for kontributor (anti-IDOR)', () => {
    expect(canEditPost('kontributor', 'user-1', 'user-1')).toBe(true);
    expect(canEditPost('kontributor', 'user-1', 'user-2')).toBe(false);
    expect(canEditPost('editor', 'editor-1', 'user-2')).toBe(true);
  });

  it('requires MFA for privileged editorial/admin roles', () => {
    expect(requiresMfa('super_admin')).toBe(true);
    expect(requiresMfa('admin')).toBe(true);
    expect(requiresMfa('editor')).toBe(true);
    expect(requiresMfa('kontributor')).toBe(false);
  });
});
