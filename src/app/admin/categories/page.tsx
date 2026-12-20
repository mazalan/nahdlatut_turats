import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { CategoriesManagerClient } from '@/components/features/admin/CategoriesManagerClient';
import { getAdminCategoriesAndTags } from '@/lib/dal/admin-modules';
import { checkMenuPageAccess } from '@/lib/dal/rbac';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Kategori & Tag Wacana',
  robots: { index: false, follow: false },
};

export default async function AdminCategoriesPage() {
  const access = await checkMenuPageAccess('categories');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/categories');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Kategori & Tag" roleName={access.ctx.roleName} />;
  }
  const { source, categories, tags } = await getAdminCategoriesAndTags();

  return (
    <div className="space-y-5">
      <div className="border-b border-line pb-4">
        <p className="text-[11px] font-bold tracking-wider text-accent-gold uppercase">
          CMS &amp; Redaksi · Taksonomi
        </p>
        <h1 className="font-serif text-2xl font-semibold text-fg sm:text-3xl">
          Kategori Wacana &amp; Manajemen Tag
        </h1>
        <p className="mt-1 text-xs text-fg-muted">
          Kelola rubrik artikel, berita, resensi, kajian sanad, serta daftar tag lintas konten.
        </p>
      </div>

      <CategoriesManagerClient
        initialCategories={categories}
        initialTags={tags}
        isDatabaseLive={source === 'database'}
      />
    </div>
  );
}
