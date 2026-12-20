'use client';

import { useMemo, useState } from 'react';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { Badge } from '@/components/ui/Badge';
import { DataTable } from '@/components/ui/DataTable';
import type { AuditLogSummary } from '@/lib/dal/rbac';

export function AdminAuditLogsClient({ logs }: { logs: readonly AuditLogSummary[] }) {
  const [targetFilter, setTargetFilter] = useState<string>('all');

  const targetTypes = useMemo(() => {
    const set = new Set<string>();
    for (const l of logs) set.add(l.targetType);
    return Array.from(set).sort();
  }, [logs]);

  const filtered = useMemo(() => {
    if (targetFilter === 'all') return [...logs];
    return logs.filter((l) => l.targetType === targetFilter);
  }, [logs, targetFilter]);

  const columns: LegacyColumnDef<AuditLogSummary, unknown>[] = [
    {
      accessorKey: 'createdAt',
      header: 'Waktu',
      cell: ({ row }) => (
        <span className="whitespace-nowrap tabular-nums text-fg-muted">
          {new Date(row.original.createdAt).toLocaleString('id-ID')}
        </span>
      ),
    },
    {
      accessorKey: 'actorName',
      header: 'Aktor',
      cell: ({ row }) => <span className="font-semibold text-fg">{row.original.actorName}</span>,
    },
    {
      accessorKey: 'action',
      header: 'Aksi',
      cell: ({ row }) => (
        <code className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[11px] font-medium text-brand">
          {row.original.action}
        </code>
      ),
    },
    {
      accessorKey: 'targetType',
      header: 'Target',
      cell: ({ row }) => <Badge tone="neutral">{row.original.targetType}</Badge>,
    },
    {
      accessorKey: 'metadata',
      header: 'Detail',
      cell: ({ row }) => (
        <span className="line-clamp-2 max-w-xs text-fg-secondary">
          {row.original.metadata ?? '—'}
        </span>
      ),
    },
    {
      accessorKey: 'ipAddress',
      header: 'IP',
      cell: ({ row }) => (
        <span className="font-mono text-[11px] text-fg-muted">
          {row.original.ipAddress ?? '—'}
        </span>
      ),
    },
  ];

  return (
    <DataTable
      data={filtered}
      columns={columns}
      searchPlaceholder="Cari aktor, aksi, atau detail log…"
      emptyTitle="Belum ada catatan audit"
      emptyDescription="Aktivitas sensitif admin akan otomatis terekam di sini."
      defaultPageSize={25}
      toolbarSlot={
        <select
          aria-label="Filter tipe target"
          value={targetFilter}
          onChange={(e) => setTargetFilter(e.target.value)}
          className="h-9 rounded-xl border border-line bg-surface px-3 text-xs text-fg outline-none focus:border-brand"
        >
          <option value="all">Semua Target ({logs.length})</option>
          {targetTypes.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      }
      csvExport={{
        fileName: 'audit-log-nahdlatut-turats',
        columns: [
          { header: 'Waktu', accessor: (l) => l.createdAt },
          { header: 'Aktor', accessor: (l) => l.actorName },
          { header: 'Aksi', accessor: (l) => l.action },
          { header: 'Target', accessor: (l) => l.targetType },
          { header: 'Target ID', accessor: (l) => l.targetId ?? '' },
          { header: 'Detail', accessor: (l) => l.metadata ?? '' },
          { header: 'IP', accessor: (l) => l.ipAddress ?? '' },
        ],
      }}
    />
  );
}
