import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PenSquare, Plus } from 'lucide-react';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-emerald-950 sm:text-3xl">
            Laman Statis (`/[slug]`)
          </h1>
          <p className="mt-1 text-xs text-ink-500">
            Kelola halaman profil, kebijakan privasi, syarat layanan, dan landing page mandiri.
          </p>
        </div>

        <Link
          href="/admin/pages/new"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-900 px-4 text-xs font-semibold text-parchment-50 hover:bg-emerald-800"
        >
          <Plus className="h-4 w-4" />
          Buat Laman Baru
        </Link>
      </div>

      {source === 'fallback' ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          Menampilkan data pratinjau karena PostgreSQL belum terhubung.
        </div>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-parchment-300 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-parchment-200 bg-parchment-50 text-[11px] font-semibold uppercase tracking-wide text-ink-500">
              <tr>
                <th className="px-4 py-3">Judul &amp; URL</th>
                <th className="px-4 py-3">Template</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">SEO</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-parchment-200">
              {pages.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-ink-500">
                    Belum ada laman statis. Klik <strong>Buat Laman Baru</strong> untuk menambahkan.
                  </td>
                </tr>
              ) : (
                pages.map((page) => (
                  <tr key={page.id} className="hover:bg-parchment-50/60">
                    <td className="px-4 py-3">
                      <strong className="block text-sm text-emerald-950">{page.title}</strong>
                      <span className="font-mono text-[11px] text-ink-500">/{page.slug}</span>
                    </td>
                    <td className="px-4 py-3 capitalize text-ink-700">{page.template}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          page.status === 'published'
                            ? 'bg-emerald-soft text-emerald-900'
                            : 'bg-parchment-200 text-ink-700'
                        }`}
                      >
                        {page.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-ink-600">
                      {page.noIndex ? 'noindex' : 'indexable'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/pages/${page.id}`}
                        className="inline-flex items-center gap-1 rounded-md border border-parchment-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-parchment-50"
                      >
                        <PenSquare className="h-3 w-3" />
                        Sunting
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
