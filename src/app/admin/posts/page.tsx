import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PenSquare, Plus } from 'lucide-react';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { getAdminPosts } from '@/lib/dal/cms';
import { checkMenuPageAccess } from '@/lib/dal/rbac';

export const dynamic = 'force-dynamic';

const STATUS_BADGE: Readonly<Record<string, { label: string; cls: string }>> = {
  published: { label: 'Terbit', cls: 'bg-emerald-soft text-emerald-900' },
  scheduled: { label: 'Terjadwal', cls: 'bg-blue-50 text-blue-800' },
  review: { label: 'Kurasi', cls: 'bg-gold-soft text-[#8a5a10]' },
  revision: { label: 'Revisi', cls: 'bg-amber-50 text-amber-800' },
  draft: { label: 'Draf', cls: 'bg-parchment-200 text-ink-700' },
};

export default async function AdminPostsPage() {
  const access = await checkMenuPageAccess('posts');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/posts');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Artikel & Wacana" roleName={access.ctx.roleName} />;
  }
  const { source, posts } = await getAdminPosts();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-emerald-950 sm:text-3xl">
            Artikel, Berita &amp; Wacana
          </h1>
          <p className="mt-1 text-xs text-ink-500">
            Editor WordPress-class (Tiptap) dengan blok Arab RTL, SEO per-post, dan riwayat revisi.
          </p>
        </div>

        <Link
          href="/admin/posts/new"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-900 px-4 text-xs font-semibold text-parchment-50 transition hover:bg-emerald-800"
        >
          <Plus className="h-4 w-4" />
          Tulis Artikel Baru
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
                <th className="px-4 py-3">Judul &amp; Permalink</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Penulis</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Tag</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-parchment-200">
              {posts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-ink-500">
                    Belum ada artikel tersimpan. Klik <strong>Tulis Artikel Baru</strong> untuk
                    memulai.
                  </td>
                </tr>
              ) : (
                posts.map((post) => {
                  const badge = STATUS_BADGE[post.status] ?? {
                    label: post.status,
                    cls: 'bg-parchment-200 text-ink-700',
                  };
                  return (
                    <tr key={post.id} className="hover:bg-parchment-50/60">
                      <td className="px-4 py-3">
                        <strong className="block text-sm text-emerald-950">{post.title}</strong>
                        <span className="font-mono text-[11px] text-ink-500">
                          /wacana/{post.slug}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-ink-700">{post.categoryName}</td>
                      <td className="px-4 py-3 text-ink-700">{post.authorName}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-ink-500">{post.tagCount}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            href={`/wacana/${post.slug}`}
                            className="text-[11px] font-medium text-ink-600 hover:underline"
                          >
                            Lihat
                          </Link>
                          <Link
                            href={`/admin/posts/${post.id}`}
                            className="inline-flex items-center gap-1 rounded-md border border-parchment-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-parchment-50"
                          >
                            <PenSquare className="h-3 w-3" />
                            Sunting
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
