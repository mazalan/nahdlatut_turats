/**
 * Escapes a value for safe CSV export and neutralizes spreadsheet formula injection
 * (`=`, `+`, `-`, `@`, tab, CR) per OWASP CSV Injection guidance.
 */
export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildSafeCsvString<T>(
  rows: readonly T[],
  columns: readonly { header: string; accessor: (row: T) => unknown }[],
): string {
  const headerLine = columns.map((c) => escapeCsvCell(c.header)).join(',');
  const dataLines = rows.map((row) =>
    columns.map((c) => escapeCsvCell(c.accessor(row))).join(','),
  );
  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`;
}

export function downloadSafeCsv<T>(
  fileName: string,
  rows: readonly T[],
  columns: readonly { header: string; accessor: (row: T) => unknown }[],
): void {
  const csv = buildSafeCsvString(rows, columns);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  link.href = url;
  link.download = safeName.endsWith('.csv') ? safeName : `${safeName}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
