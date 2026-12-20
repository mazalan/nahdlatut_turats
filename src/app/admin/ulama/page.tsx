import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PenSquare, Plus } from 'lucide-react';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-emerald-950 sm:text-3xl">
            Direktori Ulama, Karya &amp; Sanad
          </h1>
          <p className="mt-1 text-xs text-ink-500">
            Data wilayah bertingkat diambil langsung dari tabel PostgreSQL lokal (hasil sync CLI
            <code> bun run regions:sync</code>).
          </p>
        </div>

        <Link
          href="/admin/ulama/new"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-900 px-4 text-xs font-semibold text-parchment-50 hover:bg-emerald-800"
        >
          <Plus className="h-4 w-4" />
          Tambah Tokoh Ulama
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
                <th className="px-4 py-3">Nama Tokoh</th>
                <th className="px-4 py-3">Wilayah</th>
                <th className="px-4 py-3">Abad</th>
                <th className="px-4 py-3">Karya</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-parchment-200">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-ink-500">
                    Belum ada data ulama di PostgreSQL.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-parchment-50/60">
                    <td className="px-4 py-3">
                      <strong className="block text-sm text-emerald-950">{item.fullName}</strong>
                      {item.arabicName ? (
                        <span lang="ar" dir="rtl" className="font-arab text-xs text-ink-500">
                          {item.arabicName}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-ink-700">
                      {[item.regencyName, item.provinceName].filter(Boolean).join(', ') || '—'}
                    </td>
                    <td className="px-4 py-3 text-ink-700">
                      {item.century ? `Abad ke-${item.century}` : '—'}
                    </td>
                    <td className="px-4 py-3 text-ink-700">{item.workCount} karya</td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/ulama/${item.id}`}
                        className="inline-flex items-center gap-1 rounded-md border border-parchment-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-parchment-50"
                      >
                        <PenSquare className="h-3 w-3" />
                        Kelola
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
