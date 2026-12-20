'use client';

import Link from 'next/link';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { PenSquare } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { DataTable } from '@/components/ui/DataTable';
import type { AdminUlamaListItem } from '@/lib/dal/ulama';

export function AdminUlamaTableClient({ items }: { items: readonly AdminUlamaListItem[] }) {
  const columns: LegacyColumnDef<AdminUlamaListItem, unknown>[] = [
    {
      accessorKey: 'fullName',
      header: 'Nama Tokoh',
      cell: ({ row }) => {
        const item = row.original;
        return (
          <div className="min-w-0">
            <p className="font-semibold text-fg">{item.fullName}</p>
            {item.arabicName ? (
              <p lang="ar" dir="rtl" className="font-arab text-right text-xs text-fg-muted">
                {item.arabicName}
              </p>
            ) : null}
          </div>
        );
      },
    },
    {
      accessorKey: 'provinceName',
      header: 'Wilayah',
      cell: ({ row }) => {
        const text = [row.original.regencyName, row.original.provinceName]
          .filter(Boolean)
          .join(', ');
        return <span className="text-fg-secondary">{text || '—'}</span>;
      },
    },
    {
      accessorKey: 'century',
      header: 'Abad',
      cell: ({ row }) =>
        row.original.century ? (
          <Badge tone="gold">Abad ke-{row.original.century}</Badge>
        ) : (
          <span className="text-fg-muted">—</span>
        ),
    },
    {
      accessorKey: 'workCount',
      header: 'Karya',
      cell: ({ row }) => (
        <span className="tabular-nums text-fg-secondary">{row.original.workCount} karya</span>
      ),
    },
    {
      id: 'actions',
      header: 'Aksi',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Link
            href={`/admin/ulama/${row.original.id}`}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-fg transition hover:bg-surface-elevated"
          >
            <PenSquare className="h-3 w-3" />
            Kelola
          </Link>
        </div>
      ),
    },
  ];

  return (
    <DataTable
      data={[...items]}
      columns={columns}
      searchPlaceholder="Cari nama ulama, nama Arab, atau wilayah…"
      emptyTitle="Belum ada data ulama"
      emptyDescription='Klik "Tambah Tokoh Ulama" untuk mulai mendata biografi, karya, dan sanad.'
      defaultPageSize={10}
      csvExport={{
        fileName: 'direktori-ulama-nahdlatut-turats',
        columns: [
          { header: 'Nama Lengkap', accessor: (u) => u.fullName },
          { header: 'Nama Arab', accessor: (u) => u.arabicName ?? '' },
          { header: 'Pesantren', accessor: (u) => u.pesantrenName ?? '' },
          { header: 'Kabupaten/Kota', accessor: (u) => u.regencyName ?? '' },
          { header: 'Provinsi', accessor: (u) => u.provinceName ?? '' },
          { header: 'Abad', accessor: (u) => u.century ?? '' },
          { header: 'Jumlah Karya', accessor: (u) => u.workCount },
          { header: 'Slug', accessor: (u) => u.slug },
        ],
      }}
    />
  );
}
