import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { OrdersManagerClient } from '@/components/features/admin/OrdersManagerClient';
import { getAdminOrders } from '@/lib/dal/admin-modules';
import { checkMenuPageAccess } from '@/lib/dal/rbac';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Pesanan Store',
  robots: { index: false, follow: false },
};

export default async function AdminOrdersPage() {
  const access = await checkMenuPageAccess('orders');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/orders');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Pesanan Store" roleName={access.ctx.roleName} />;
  }
  const { source, items } = await getAdminOrders();

  return (
    <div className="space-y-5">
      <div className="border-b border-line pb-4">
        <p className="text-[11px] font-bold tracking-wider text-accent-gold uppercase">
          Store &amp; Niaga · Transaksi
        </p>
        <h1 className="font-serif text-2xl font-semibold text-fg sm:text-3xl">
          Manajemen Pesanan &amp; Pengiriman
        </h1>
        <p className="mt-1 text-xs text-fg-muted">
          Pantau pembayaran, input kurir/nomor resi, cetak invoice ringkas, dan ekspor laporan CSV.
        </p>
      </div>

      <OrdersManagerClient initialItems={items} isDatabaseLive={source === 'database'} />
    </div>
  );
}
