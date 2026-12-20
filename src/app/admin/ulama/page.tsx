import Link from 'next/link';
import { redirect } from 'next/navigation';
import { GitBranch, Plus } from 'lucide-react';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { AdminUlamaTableClient } from '@/components/features/AdminUlamaTableClient';
import { checkMenuPageAccess } from '@/lib/dal/rbac';
import { getAdminUlamaList } from '@/lib/dal/ulama';

export const dynamic = 'force-dynamic';

export default async function AdminUlamaPage() {
  const access = await checkMenuPageAccess('ulama');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/ulama');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Direktori Ulama" roleName={access.ctx.roleName} />;
  }
  const { source, items } = await getAdminUlamaList();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="text-[11px] font-bold tracking-wider text-accent-gold uppercase">
            Khazanah Nusantara · Direktori
          </p>
          <h1 className="font-serif text-2xl font-semibold text-fg sm:text-3xl">
            Direktori Ulama, Karya &amp; Sanad
          </h1>
          <p className="mt-1 text-xs text-fg-muted">
            Data wilayah bertingkat diambil langsung dari tabel PostgreSQL lokal (hasil sync CLI{' '}
            <code>bun run regions:sync</code>).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/ulama/sanad"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-xs font-semibold text-fg shadow-xs transition hover:border-brand hover:text-brand"
          >
            <GitBranch className="h-4 w-4" />
            Kelola Sanad
          </Link>
          <Link
            href="/admin/ulama/new"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-4 text-xs font-semibold text-brand-fg shadow-xs transition hover:bg-brand-hover"
          >
            <Plus className="h-4 w-4" />
            Tambah Tokoh Ulama
          </Link>
        </div>
      </div>

      {source === 'fallback' ? (
        <div className="rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          Menampilkan data pratinjau karena PostgreSQL belum terhubung.
        </div>
      ) : null}

      <AdminUlamaTableClient items={items} />
    </div>
  );
}
