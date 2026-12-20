import { describe, expect, it } from 'vitest';
import { buildDefaultPermissions, DEFAULT_ADMIN_MENUS } from '@/lib/data/rbac-defaults';
import {
  digitizationPageUpdateSchema,
  digitizationProjectCreateSchema,
  digitizationScanConfirmSchema,
  parseVisionOcrJson,
} from '@/lib/validators/digitization';

describe('digitization studio validators & OCR JSON parser', () => {
  it('parses fenced Vision AI JSON output cleanly', () => {
    const raw = [
      '```json',
      JSON.stringify({
        headingAr: 'باب الطهارة',
        matanAr: 'المياه سبع مياه',
        syarahAr: 'أي التي يجوز التطهير بها',
        footnotesAr: '(١) ذكره النووي',
        uncertainWords: ['  التطهير ', ''],
      }),
      '```',
    ].join('\n');

    expect(parseVisionOcrJson(raw)).toEqual({
      headingAr: 'باب الطهارة',
      matanAr: 'المياه سبع مياه',
      syarahAr: 'أي التي يجوز التطهير بها',
      footnotesAr: '(١) ذكره النووي',
      uncertainWords: ['التطهير'],
    });
  });

  it('falls back safely to syarahAr when provider returns plain text instead of JSON', () => {
    const res = parseVisionOcrJson('بسم الله الرحمن الرحيم\nالحمد لله رب العالمين');
    expect(res.headingAr).toBeNull();
    expect(res.syarahAr).toContain('بسم الله الرحمن الرحيم');
    expect(res.uncertainWords).toEqual([]);
  });

  it('handles empty OCR response safely', () => {
    expect(parseVisionOcrJson('   ')).toEqual({
      headingAr: null,
      matanAr: null,
      syarahAr: null,
      footnotesAr: null,
      uncertainWords: [],
    });
  });

  it('validates digitization project metadata including Pegon/Jawi script types', () => {
    const ok = digitizationProjectCreateSchema.safeParse({
      titleAr: 'سفينة النجاة',
      titleLatin: 'Safinatun Najah Pegon',
      authorNameAr: 'سالم بن سمير',
      authorNameLatin: 'Syaikh Salim bin Sumair',
      categoryId: 'mcat-16',
      scriptType: 'pegon',
    });
    expect(ok.success).toBe(true);

    const bad = digitizationProjectCreateSchema.safeParse({
      titleAr: 'a',
      titleLatin: '',
      authorNameAr: '',
      authorNameLatin: '',
      categoryId: 'mcat-16',
      scriptType: 'latin',
    });
    expect(bad.success).toBe(false);
  });

  it('rejects unsafe r2Key traversal or non-image extensions for scan confirmation', () => {
    expect(
      digitizationScanConfirmSchema.safeParse({
        projectId: 'dproj-1234',
        pageNumber: 1,
        r2Key: 'uploads/2026/12/550e8400-e29b-41d4-a716-446655440000.webp',
        declaredMimeType: 'image/webp',
      }).success,
    ).toBe(true);

    expect(
      digitizationScanConfirmSchema.safeParse({
        projectId: 'dproj-1234',
        pageNumber: 1,
        r2Key: '../secrets/passwd.webp',
        declaredMimeType: 'image/webp',
      }).success,
    ).toBe(false);

    expect(
      digitizationScanConfirmSchema.safeParse({
        projectId: 'dproj-1234',
        pageNumber: 1,
        r2Key: 'uploads/2026/12/550e8400-e29b-41d4-a716-446655440000.php',
        declaredMimeType: 'image/webp',
      }).success,
    ).toBe(false);
  });

  it('validates pentashihan page save statuses strictly', () => {
    expect(
      digitizationPageUpdateSchema.safeParse({
        pageId: 'dpage-1234',
        headingAr: 'مقدمة',
        syarahAr: 'نص تجريبي',
        status: 'reviewed',
      }).success,
    ).toBe(true);

    expect(
      digitizationPageUpdateSchema.safeParse({
        pageId: 'dpage-1234',
        status: 'queued',
      }).success,
    ).toBe(false);
  });

  it('registers Studio Digitalisasi menu in RBAC defaults for Super Admin, Admin, and Pustakawan', () => {
    const menu = DEFAULT_ADMIN_MENUS.find((m) => m.id === 'menu-digitize');
    expect(menu?.routePath).toBe('/admin/digitize');
    expect(menu?.parentId).toBe('menu-group-turats');

    const perms = buildDefaultPermissions().filter((p) => p.menuId === 'menu-digitize');
    const roleIds = new Set(perms.map((p) => p.roleId));
    expect(roleIds.has('role-super-admin')).toBe(true);
    expect(roleIds.has('role-admin')).toBe(true);
    expect(roleIds.has('role-pustakawan')).toBe(true);
    expect(roleIds.has('role-kontributor')).toBe(false);
  });
});
