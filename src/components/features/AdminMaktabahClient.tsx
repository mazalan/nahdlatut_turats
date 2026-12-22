'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { BookOpen, Database, Plus, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import {
  queueBookSyncJobAction,
  registerMaktabahBookAction,
  seedMaktabahCategoriesAction,
} from '@/app/admin/maktabah/actions';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DataTable } from '@/components/ui/DataTable';
import type { CoverTheme } from '@/lib/maktabah/categories';
import type { CatalogBookCard } from '@/lib/maktabah/reader-service';

interface AdminMaktabahClientProps {
  source: 'database' | 'fallback';
  categories: { id: string; nameId: string; coverTheme: CoverTheme }[];
  books: CatalogBookCard[];
}

export function AdminMaktabahClient({ source, categories, books }: AdminMaktabahClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [titleLatin, setTitleLatin] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [authorNameLatin, setAuthorNameLatin] = useState('');
  const [authorNameAr, setAuthorNameAr] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? 'mcat-16');
  const [shamelaBookId, setShamelaBookId] = useState('');
  const [totalPages, setTotalPages] = useState('100');

  function handleRegister(e: React.FormEvent<HTMLFormElement>): void {
    e.preventDefault();
    startTransition(async () => {
      const res = await registerMaktabahBookAction({
        titleLatin,
        titleAr,
        authorNameLatin,
        authorNameAr,
        categoryId,
        shamelaBookId: shamelaBookId ? Number(shamelaBookId) : null,
        totalPages: Number(totalPages) || 1,
        totalVolumes: 1,
      });
      if (res.ok) {
        toast.success(res.message);
        setTitleLatin('');
        setTitleAr('');
        setAuthorNameLatin('');
        setAuthorNameAr('');
        setShamelaBookId('');
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  const columns: LegacyColumnDef<CatalogBookCard, unknown>[] = [
    {
      accessorKey: 'titleLatin',
      header: 'Kitab',
      cell: ({ row }) => {
        const b = row.original;
        return (
          <div className="min-w-0">
            <p className="font-semibold text-fg">{b.titleLatin}</p>
            <p lang="ar" dir="rtl" className="font-arab text-right text-xs text-fg-muted">
              {b.titleAr}
            </p>
          </div>
        );
      },
    },
    {
      accessorKey: 'categoryNameId',
      header: 'Disiplin',
      cell: ({ row }) => <span className="text-fg-secondary">{row.original.categoryNameId}</span>,
    },
    {
      accessorKey: 'shamelaBookId',
      header: 'ID Eksternal',
      cell: ({ row }) => (
        <span className="font-mono text-[11px] text-fg-muted">
          {row.original.shamelaBookId ?? 'Lokal'}
        </span>
      ),
    },
    {
      accessorKey: 'syncStatus',
      header: 'Status Sync',
      cell: ({ row }) => {
        const st = row.original.syncStatus;
        return (
          <Badge tone={st === 'complete' ? 'emerald' : st === 'partial' ? 'amber' : 'neutral'} dot>
            {st}
          </Badge>
        );
      },
    },
    {
      id: 'actions',
      header: 'Reader & Sync',
      enableSorting: false,
      cell: ({ row }) => {
        const book = row.original;
        return (
          <div className="flex items-center justify-end gap-1.5">
            {book.shamelaBookId ? (
              <Button
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    const res = await queueBookSyncJobAction(book.id);
                    if (res.ok) toast.success(res.message);
                    else toast.error(res.message);
                    router.refresh();
                  })
                }
              >
                <RefreshCw className="h-3 w-3" />
                Sync
              </Button>
            ) : null}
            <Link
              href={`/kitab/${book.slug}`}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-fg transition hover:bg-surface-elevated"
            >
              <BookOpen className="h-3 w-3" />
              Buka
            </Link>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="text-[11px] font-bold tracking-wider text-accent-gold uppercase">
            Khazanah Maktabah · Katalog
          </p>
          <h1 className="font-serif text-2xl font-semibold text-fg sm:text-3xl">
            Manajemen Maktabah Kitab
          </h1>
          <p className="mt-1 text-xs text-fg-muted">
            Daftarkan kitab lokal atau hubungkan ke sumber read-through MCP agar setiap halaman
            otomatis tersimpan permanen di PostgreSQL.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/maktabah/kurasi"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-brand/35 bg-brand-soft px-3.5 text-xs font-semibold text-brand transition hover:border-brand hover:bg-brand hover:text-brand-fg"
          >
            Kurasi &amp; Kategori
          </Link>
          <Button
            variant="outline"
            size="sm"
            loading={isPending}
            onClick={() =>
              startTransition(async () => {
                const res = await seedMaktabahCategoriesAction();
                if (res.ok) toast.success(res.message);
                else toast.error(res.message);
                router.refresh();
              })
            }
          >
            <Database className="h-3.5 w-3.5" />
            Seed 40 Kategori
          </Button>
        </div>
      </div>

      {source === 'fallback' ? (
        <div className="rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          Menampilkan katalog contoh karena tabel <code>maktabah_books</code> belum terhubung atau
          belum terisi.
        </div>
      ) : null}

      <form
        onSubmit={handleRegister}
        className="rounded-2xl border border-line bg-surface p-5 text-xs shadow-xs"
      >
        <h2 className="font-serif mb-3 text-lg font-semibold text-fg">Daftarkan Kitab Baru</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <input
            type="text"
            required
            value={titleLatin}
            onChange={(e) => setTitleLatin(e.target.value)}
            placeholder="Judul Latin (mis. Fathul Qarib)"
            className="h-9 rounded-xl border border-line bg-surface-soft px-3 text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
          />
          <input
            type="text"
            required
            lang="ar"
            dir="rtl"
            value={titleAr}
            onChange={(e) => setTitleAr(e.target.value)}
            placeholder="عنوان الكتاب بالعربية"
            className="font-arab h-9 rounded-xl border border-line bg-surface-soft px-3 text-right text-sm text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
          />
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="h-9 rounded-xl border border-line bg-surface-soft px-2.5 text-fg outline-none focus:border-brand"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nameId}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={authorNameLatin}
            onChange={(e) => setAuthorNameLatin(e.target.value)}
            placeholder="Pengarang (Latin)"
            className="h-9 rounded-xl border border-line bg-surface-soft px-3 text-fg outline-none focus:border-brand"
          />
          <input
            type="text"
            lang="ar"
            dir="rtl"
            value={authorNameAr}
            onChange={(e) => setAuthorNameAr(e.target.value)}
            placeholder="اسم المؤلف"
            className="font-arab h-9 rounded-xl border border-line bg-surface-soft px-3 text-right text-sm text-fg outline-none focus:border-brand"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              value={shamelaBookId}
              onChange={(e) => setShamelaBookId(e.target.value)}
              placeholder="ID Shamela"
              className="h-9 rounded-xl border border-line bg-surface-soft px-2.5 text-fg outline-none focus:border-brand"
            />
            <input
              type="number"
              value={totalPages}
              onChange={(e) => setTotalPages(e.target.value)}
              placeholder="Total Hlm"
              className="h-9 rounded-xl border border-line bg-surface-soft px-2.5 text-fg outline-none focus:border-brand"
            />
          </div>
        </div>
        <Button
          type="submit"
          className="mt-4"
          loading={isPending}
          disabled={!titleLatin.trim() || !titleAr.trim()}
        >
          <Plus className="h-3.5 w-3.5" />
          Daftarkan Kitab
        </Button>
      </form>

      <DataTable
        data={books}
        columns={columns}
        searchPlaceholder="Cari judul Arab/Latin atau disiplin…"
        emptyTitle="Belum ada kitab di Maktabah"
        defaultPageSize={10}
        csvExport={{
          fileName: 'katalog-maktabah-nahdlatut-turats',
          columns: [
            { header: 'Judul Latin', accessor: (b) => b.titleLatin },
            { header: 'Judul Arab', accessor: (b) => b.titleAr },
            { header: 'Pengarang', accessor: (b) => b.authorNameLatin },
            { header: 'Disiplin', accessor: (b) => b.categoryNameId },
            { header: 'ID Shamela', accessor: (b) => b.shamelaBookId ?? '' },
            { header: 'Status Sync', accessor: (b) => b.syncStatus },
            { header: 'Slug', accessor: (b) => b.slug },
          ],
        }}
      />
    </div>
  );
}
