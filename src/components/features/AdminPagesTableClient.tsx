'use client';

import Link from 'next/link';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { ExternalLink, PenSquare } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { DataTable } from '@/components/ui/DataTable';
import type { AdminPageListItem } from '@/lib/dal/cms';

export function AdminPagesTableClient({ pages }: { pages: readonly AdminPageListItem[] }) {
  const columns: LegacyColumnDef<AdminPageListItem, unknown>[] = [
    {
      accessorKey: 'title',
      header: 'Judul & URL',
      cell: ({ row }) => {
        const page = row.original;
        return (
          <div className="min-w-0">
            <p className="font-semibold text-fg">{page.title}</p>
            <p className="font-mono text-[11px] text-fg-muted">/{page.slug}</p>
          </div>
        );
      },
    },
    {
      accessorKey: 'template',
      header: 'Template',
      cell: ({ row }) => (
        <span className="capitalize text-fg-secondary">{row.original.template}</span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => {
        const st = row.original.status;
        return (
          <Badge tone={st === 'published' ? 'emerald' : st === 'archived' ? 'rose' : 'neutral'} dot>
            {st}
          </Badge>
        );
      },
    },
    {
      accessorKey: 'noIndex',
      header: 'SEO',
      cell: ({ row }) => (
        <Badge tone={row.original.noIndex ? 'amber' : 'sky'}>
          {row.original.noIndex ? 'noindex' : 'indexable'}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: 'Aksi',
      enableSorting: false,
      cell: ({ row }) => {
        const page = row.original;
        return (
          <div className="flex items-center justify-end gap-1.5">
            {page.status === 'published' ? (
              <Link
                href={`/${page.slug}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line text-fg-muted transition hover:bg-surface-elevated hover:text-fg"
                title="Buka laman publik"
                aria-label={`Lihat ${page.title}`}
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            ) : null}
            <Link
              href={`/admin/pages/${page.id}`}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-fg transition hover:bg-surface-elevated"
            >
              <PenSquare className="h-3 w-3" />
              Sunting
            </Link>
          </div>
        );
      },
    },
  ];

  return (
    <DataTable
      data={[...pages]}
      columns={columns}
      searchPlaceholder="Cari judul atau slug laman…"
      emptyTitle="Belum ada laman statis"
      emptyDescription='Klik "Buat Laman Baru" untuk menambahkan halaman profil, legal, atau landing page.'
      defaultPageSize={10}
      csvExport={{
        fileName: 'laman-statis-nahdlatut-turats',
        columns: [
          { header: 'Judul', accessor: (p) => p.title },
          { header: 'Slug', accessor: (p) => p.slug },
          { header: 'Template', accessor: (p) => p.template },
          { header: 'Status', accessor: (p) => p.status },
          { header: 'NoIndex', accessor: (p) => (p.noIndex ? 'Ya' : 'Tidak') },
          { header: 'Penulis', accessor: (p) => p.authorName },
          { header: 'Diperbarui', accessor: (p) => p.updatedAt },
        ],
      }}
    />
  );
}
