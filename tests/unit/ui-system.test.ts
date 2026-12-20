import { describe, expect, it } from 'vitest';
import {
  ADMIN_COMMAND_ITEMS,
  DEFAULT_COMMAND_ITEMS,
} from '@/components/ui/CommandPalette';
import { cn } from '@/lib/ui/cn';
import { buildSafeCsvString, escapeCsvCell } from '@/lib/ui/csv';

describe('UI system utilities & security helpers', () => {
  it('escapes quotes and neutralizes CSV formula injection payloads (OWASP)', () => {
    expect(escapeCsvCell('=CMD|\' /C calc\'!A0')).toBe('"\'=CMD|\' /C calc\'!A0"');
    expect(escapeCsvCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(escapeCsvCell('-1+2')).toBe('"\'-1+2"');
    expect(escapeCsvCell('@evil')).toBe('"\'@evil"');
    expect(escapeCsvCell('Kitab "Klasik"')).toBe('"Kitab ""Klasik"""');
    expect(escapeCsvCell(null)).toBe('""');
    expect(escapeCsvCell(42)).toBe('"42"');
  });

  it('builds UTF-8 BOM safe CSV output with CRLF rows', () => {
    const csv = buildSafeCsvString(
      [
        { code: 'NT-1', note: '=HYPERLINK("https://evil.example")' },
        { code: 'NT-2', note: 'Aman, Terverifikasi' },
      ],
      [
        { header: 'Kode', accessor: (r) => r.code },
        { header: 'Catatan', accessor: (r) => r.note },
      ],
    );

    expect(csv.startsWith('\uFEFF"Kode","Catatan"\r\n')).toBe(true);
    expect(csv).toContain('"\'=HYPERLINK(""https://evil.example"")"');
    expect(csv).toContain('"Aman, Terverifikasi"');
  });

  it('merges conflicting Tailwind classes cleanly via cn()', () => {
    expect(cn('px-2 py-1 text-xs', 'px-4 text-sm')).toBe('py-1 px-4 text-sm');
  });

  it('keeps public CommandPalette free of admin menus and exposes full admin palette separately', () => {
    const publicHrefs = new Set(DEFAULT_COMMAND_ITEMS.map((i) => i.href));
    expect(publicHrefs.has('/kitab')).toBe(true);
    expect(publicHrefs.has('/wacana')).toBe(true);
    expect(publicHrefs.has('/ulama')).toBe(true);
    expect(publicHrefs.has('/admin')).toBe(false);
    expect(publicHrefs.has('/admin/users')).toBe(false);
    expect(publicHrefs.has('/admin/roles')).toBe(false);

    const adminHrefs = new Set(ADMIN_COMMAND_ITEMS.map((i) => i.href));
    expect(adminHrefs.has('/showcase')).toBe(true);
    expect(adminHrefs.has('/admin')).toBe(true);
    expect(adminHrefs.has('/admin/digitize')).toBe(true);
    expect(adminHrefs.has('/admin/inventaris')).toBe(true);
    expect(adminHrefs.has('/admin/store')).toBe(true);
    expect(adminHrefs.has('/admin/orders')).toBe(true);
    expect(adminHrefs.has('/kitab')).toBe(true);
  });
});
