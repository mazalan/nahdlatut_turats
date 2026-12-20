import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { StoreManagerClient } from '@/components/features/admin/StoreManagerClient';
import { getAdminProducts } from '@/lib/dal/admin-modules';
import { checkMenuPageAccess } from '@/lib/dal/rbac';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Produk Turats Store',
  robots: { index: false, follow: false },
};

export default async function AdminStorePage() {
  const access = await checkMenuPageAccess('store');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/store');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Produk Store" roleName={access.ctx.roleName} />;
  }
  const { source, items } = await getAdminProducts();

  return (
    <div className="space-y-5">
      <div className="border-b border-line pb-4">
        <p className="text-[11px] font-bold tracking-wider text-accent-gold uppercase">
          Store &amp; Niaga · Katalog
        </p>
        <h1 className="font-serif text-2xl font-semibold text-fg sm:text-3xl">
          Manajemen Produk Turats Store
        </h1>
        <p className="mt-1 text-xs text-fg-muted">
          Kelola kitab cetak tahqiq, faksimili manuskrip, ISBN, stok, berat kirim, dan varian
          dinamis.
        </p>
      </div>

      <StoreManagerClient initialItems={items} isDatabaseLive={source === 'database'} />
    </div>
  );
}
