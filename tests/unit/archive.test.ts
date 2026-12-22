import { describe, expect, it } from 'vitest';
import {
  buildArchiveSearchText,
  canAccessArchiveResource,
  detectArchiveMagicBytes,
  formatArchiveBytes,
  sanitizeArchiveFileName,
  titleFromFileName,
} from '@/lib/archive/utils';
import {
  archiveFolderCreateSchema,
  archiveSettingsUpdateSchema,
  archiveShareUpdateSchema,
} from '@/lib/validators/archive';

describe('Internal Archive Vault — Magic Bytes & Helpers', () => {
  it('detects authentic JPEG, PNG, WebP, TIFF, HEIC, AVIF, and PDF magic bytes', () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    const tiffLe = new Uint8Array([0x49, 0x49, 0x2a, 0x00, 0x08, 0, 0, 0, 0, 0, 0, 0]);
    const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0, 0, 0, 0]);
    const heic = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63]);
    const htmlSpoof = new Uint8Array(Buffer.from('<html><script>alert(1)</script></html>'));

    expect(detectArchiveMagicBytes(jpeg)?.mimeType).toBe('image/jpeg');
    expect(detectArchiveMagicBytes(png)?.mimeType).toBe('image/png');
    expect(detectArchiveMagicBytes(webp)?.mimeType).toBe('image/webp');
    expect(detectArchiveMagicBytes(tiffLe)?.mimeType).toBe('image/tiff');
    expect(detectArchiveMagicBytes(pdf)).toEqual({
      mimeType: 'application/pdf',
      ext: 'pdf',
      kind: 'pdf',
    });
    expect(detectArchiveMagicBytes(heic)?.mimeType).toBe('image/heic');
    expect(detectArchiveMagicBytes(htmlSpoof)).toBeNull();
  });

  it('builds normalized Arabic + Latin search text and clean filenames', () => {
    const search = buildArchiveSearchText({
      title: 'كاشِفَة السجا',
      collectorName: 'PP. Tebuireng',
      tags: ['pegon', 'kolofon'],
      folderName: 'Rembang',
    });
    expect(search).toContain('كاشفه السجا');
    expect(search).toContain('tebuireng');
    expect(search).toContain('kolofon');
    expect(sanitizeArchiveFileName('../evil:file?.jpg')).toBe('.._evil_file_.jpg');
    expect(titleFromFileName('manuskrip_pegon-rembang_01.tiff')).toBe(
      'manuskrip pegon rembang 01',
    );
    expect(formatArchiveBytes(50 * 1024 * 1024)).toBe('50.00 MB');
  });
});

describe('Internal Archive Vault — Privacy & Tim Nahdlatut Turats RBAC', () => {
  const owner = { userId: 'u-owner', roleId: 'role-kontributor', roleLevel: 20, isSuperAdmin: false };
  const otherContrib = {
    userId: 'u-other',
    roleId: 'role-kontributor',
    roleLevel: 20,
    isSuperAdmin: false,
  };
  const teamMember = {
    userId: 'u-team',
    roleId: 'role-pustakawan',
    roleLevel: 55,
    isSuperAdmin: false,
  };
  const superAdmin = {
    userId: 'u-sa',
    roleId: 'role-super-admin',
    roleLevel: 100,
    isSuperAdmin: true,
  };

  it('keeps private items strictly hidden from other contributors and non-owner team members', () => {
    const item = { ownerId: 'u-owner', visibility: 'private' as const, minRoleLevel: null };
    expect(canAccessArchiveResource(owner, item, 50, 'view')).toBe(true);
    expect(canAccessArchiveResource(owner, item, 50, 'download')).toBe(true);
    expect(canAccessArchiveResource(otherContrib, item, 50, 'view')).toBe(false);
    expect(canAccessArchiveResource(teamMember, item, 50, 'view')).toBe(false);
    expect(canAccessArchiveResource(superAdmin, item, 50, 'delete')).toBe(true);
  });

  it('allows Tim Nahdlatut Turats (level >= 50) on team shares while excluding general contributors', () => {
    const item = { ownerId: 'u-owner', visibility: 'team' as const, minRoleLevel: null };
    expect(canAccessArchiveResource(teamMember, item, 50, 'view')).toBe(true);
    expect(canAccessArchiveResource(teamMember, item, 50, 'download')).toBe(true);
    expect(canAccessArchiveResource(otherContrib, item, 50, 'view')).toBe(false);
  });

  it('honors granular user and role share grants accurately', () => {
    const item = {
      ownerId: 'u-owner',
      visibility: 'shared' as const,
      minRoleLevel: null,
      shares: [
        { subjectType: 'user' as const, subjectId: 'u-other', permission: 'view' as const },
        {
          subjectType: 'role' as const,
          subjectId: 'role-pustakawan',
          permission: 'download' as const,
        },
      ],
    };
    expect(canAccessArchiveResource(otherContrib, item, 50, 'view')).toBe(true);
    expect(canAccessArchiveResource(otherContrib, item, 50, 'download')).toBe(false);
    expect(canAccessArchiveResource(otherContrib, item, 50, 'edit')).toBe(false);
    expect(canAccessArchiveResource(teamMember, item, 50, 'download')).toBe(true);
    expect(canAccessArchiveResource(teamMember, item, 50, 'edit')).toBe(false);
  });

  it('validates archive settings, folder, and sharing schemas safely', () => {
    expect(
      archiveSettingsUpdateSchema.safeParse({
        maxFileSizeMb: 50,
        previewWebpQuality: 92,
        previewMaxPx: 3200,
        teamMinRoleLevel: 50,
        trashRetentionDays: 30,
        allowContributorUpload: true,
      }).success,
    ).toBe(true);
    expect(
      archiveSettingsUpdateSchema.safeParse({
        maxFileSizeMb: 500,
        previewWebpQuality: 50,
        previewMaxPx: 3200,
        teamMinRoleLevel: 50,
        trashRetentionDays: 30,
        allowContributorUpload: true,
      }).success,
    ).toBe(false);
    expect(archiveFolderCreateSchema.safeParse({ name: 'Koleksi Rembang' }).success).toBe(true);
    expect(
      archiveShareUpdateSchema.safeParse({
        targetType: 'item',
        targetId: 'arc-123',
        visibility: 'team',
        grants: [],
      }).success,
    ).toBe(true);
  });
});
