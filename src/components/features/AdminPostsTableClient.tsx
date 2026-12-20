'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { ExternalLink, PenSquare } from 'lucide-react';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { DataTable } from '@/components/ui/DataTable';
import type { AdminPostListItem } from '@/lib/dal/cms';

const STATUS_BADGE: Readonly<
  Record<AdminPostListItem['status'], { label: string; tone: BadgeTone }>
> = {
  published: { label: 'Terbit', tone: 'emerald' },
  scheduled: { label: 'Terjadwal', tone: 'sky' },
  review: { label: 'Kurasi', tone: 'gold' },
  revision: { label: 'Revisi', tone: 'amber' },
  draft: { label: 'Draf', tone: 'neutral' },
};

const STATUS_OPTIONS: readonly { value: 'all' | AdminPostListItem['status']; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'published', label: 'Terbit' },
  { value: 'review', label: 'Kurasi' },
  { value: 'scheduled', label: 'Terjadwal' },
  { value: 'revision', label: 'Revisi' },
  { value: 'draft', label: 'Draf' },
];

export function AdminPostsTableClient({ posts }: { posts: readonly AdminPostListItem[] }) {
  const [statusFilter, setStatusFilter] = useState<'all' | AdminPostListItem['status']>('all');

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return [...posts];
    return posts.filter((p) => p.status === statusFilter);
  }, [posts, statusFilter]);

  const columns: LegacyColumnDef<AdminPostListItem, unknown>[] = [
    {
      accessorKey: 'title',
      header: 'Judul & Permalink',
      cell: ({ row }) => {
        const post = row.original;
        return (
          <div className="min-w-0">
            <p className="line-clamp-1 font-semibold text-fg">{post.title}</p>
            <p className="font-mono text-[11px] text-fg-muted">/wacana/{post.slug}</p>
          </div>
        );
      },
    },
    {
      accessorKey: 'categoryName',
      header: 'Kategori',
      cell: ({ row }) => <Badge tone="neutral">{row.original.categoryName}</Badge>,
    },
    {
      accessorKey: 'authorName',
      header: 'Penulis',
      cell: ({ row }) => <span className="text-fg-secondary">{row.original.authorName}</span>,
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => {
        const st = STATUS_BADGE[row.original.status];
        return (
          <Badge tone={st.tone} dot>
            {st.label}
          </Badge>
        );
      },
    },
    {
      accessorKey: 'tagCount',
      header: 'Tag',
      cell: ({ row }) => <span className="tabular-nums text-fg-muted">{row.original.tagCount}</span>,
    },
    {
      id: 'actions',
      header: 'Aksi',
      enableSorting: false,
      cell: ({ row }) => {
        const post = row.original;
        return (
          <div className="flex items-center justify-end gap-1.5">
            <Link
              href={`/wacana/${post.slug}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line text-fg-muted transition hover:bg-surface-elevated hover:text-fg"
              title="Lihat artikel publik"
              aria-label={`Lihat ${post.title}`}
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <Link
              href={`/admin/posts/${post.id}`}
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
      data={filtered}
      columns={columns}
      searchPlaceholder="Cari judul, slug, kategori, atau penulis…"
      emptyTitle="Belum ada artikel yang sesuai"
      emptyDescription='Klik "Tulis Artikel Baru" atau ubah filter status di atas.'
      defaultPageSize={10}
      toolbarSlot={
        <div className="flex flex-wrap items-center gap-1">
          {STATUS_OPTIONS.map((opt) => {
            const active = statusFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`h-8 cursor-pointer rounded-full border px-2.5 text-[11px] font-semibold transition ${
                  active
                    ? 'border-brand bg-brand text-brand-fg'
                    : 'border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      }
      csvExport={{
        fileName: 'artikel-wacana-nahdlatut-turats',
        columns: [
          { header: 'Judul', accessor: (p) => p.title },
          { header: 'Slug', accessor: (p) => p.slug },
          { header: 'Kategori', accessor: (p) => p.categoryName },
          { header: 'Penulis', accessor: (p) => p.authorName },
          { header: 'Status', accessor: (p) => p.status },
          { header: 'Featured', accessor: (p) => (p.isFeatured ? 'Ya' : 'Tidak') },
          { header: 'Tag', accessor: (p) => p.tagCount },
          { header: 'Diperbarui', accessor: (p) => p.updatedAt },
        ],
      }}
    />
  );
}
