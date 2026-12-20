import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Plus } from 'lucide-react';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { AdminPagesTableClient } from '@/components/features/AdminPagesTableClient';
import { getAdminPages } from '@/lib/dal/cms';
import { checkMenuPageAccess } from '@/lib/dal/rbac';

export const dynamic = 'force-dynamic';

export default async function AdminPagesListPage() {
  const access = await checkMenuPageAccess('pages');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/pages');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Laman Statis" roleName={access.ctx.roleName} />;
  }
  const { source, pages } = await getAdminPages();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="text-[11px] font-bold tracking-wider text-accent-gold uppercase">
            Redaksi &amp; Konten
          </p>
          <h1 className="font-serif text-2xl font-semibold text-fg sm:text-3xl">
            Laman Statis (/[slug])
          </h1>
          <p className="mt-1 text-xs text-fg-muted">
            Kelola halaman profil, kebijakan privasi, syarat layanan, dan landing page mandiri.
          </p>
        </div>

        <Link
          href="/admin/pages/new"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-4 text-xs font-semibold text-brand-fg shadow-xs transition hover:bg-brand-hover"
        >
          <Plus className="h-4 w-4" />
          Buat Laman Baru
        </Link>
      </div>

      {source === 'fallback' ? (
        <div className="rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          Menampilkan data pratinjau karena PostgreSQL belum terhubung.
        </div>
      ) : null}

      <AdminPagesTableClient pages={pages} />
    </div>
  );
}
