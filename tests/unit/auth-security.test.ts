import { describe, expect, it } from 'vitest';
import { sanitizeNextPath } from '@/lib/security/redirect';

describe('auth redirect & Open Redirect hardening', () => {
  it('permits valid internal admin, contributor, and reader paths', () => {
    expect(sanitizeNextPath('/admin')).toBe('/admin');
    expect(sanitizeNextPath('/admin/digitize/dproj-123')).toBe('/admin/digitize/dproj-123');
    expect(sanitizeNextPath('/admin/posts?status=draft')).toBe('/admin/posts?status=draft');
    expect(sanitizeNextPath('/kontributor/workspace')).toBe('/kontributor/workspace');
    expect(sanitizeNextPath('/kitab')).toBe('/kitab');
    expect(sanitizeNextPath('/kitab/kasyifatus-saja?p=3')).toBe('/kitab/kasyifatus-saja?p=3');
  });

  it('blocks external URLs, protocol-relative URLs, backslashes, and CRLF', () => {
    expect(sanitizeNextPath('https://evil.example/admin')).toBe('/admin');
    expect(sanitizeNextPath('//evil.example/admin')).toBe('/admin');
    expect(sanitizeNextPath('/\\evil.example')).toBe('/admin');
    expect(sanitizeNextPath('javascript:alert(1)')).toBe('/admin');
    expect(sanitizeNextPath('/admin\r\nSet-Cookie: hacked=1')).toBe('/admin');
    expect(sanitizeNextPath('/admin:evil')).toBe('/admin');
  });

  it('blocks non-allow-listed prefixes and empty inputs', () => {
    expect(sanitizeNextPath('/admin-fake')).toBe('/admin');
    expect(sanitizeNextPath('/kitab-fake')).toBe('/admin');
    expect(sanitizeNextPath('/settings')).toBe('/admin');
    expect(sanitizeNextPath(null)).toBe('/admin');
    expect(sanitizeNextPath(undefined, '/admin/profile')).toBe('/admin/profile');
    expect(sanitizeNextPath('   ')).toBe('/admin');
  });
});
