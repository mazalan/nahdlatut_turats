import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { InventarisManagerClient } from '@/components/features/admin/InventarisManagerClient';
import { getAdminManuscripts } from '@/lib/dal/admin-modules';
import { checkMenuPageAccess } from '@/lib/dal/rbac';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Inventarisasi Manuskrip',
  robots: { index: false, follow: false },
};

export default async function AdminInventarisPage() {
  const access = await checkMenuPageAccess('inventaris');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/inventaris');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Inventarisasi Naskah" roleName={access.ctx.roleName} />;
  }
  const { source, items, ulamaOptions } = await getAdminManuscripts();

  return (
    <div className="space-y-5">
      <div className="border-b border-line pb-4">
        <p className="text-[11px] font-bold tracking-wider text-accent-gold uppercase">
          Khazanah &amp; Turats · Kodikologi
        </p>
        <h1 className="font-serif text-2xl font-semibold text-fg sm:text-3xl">
          Inventarisasi Manuskrip Kuno
        </h1>
        <p className="mt-1 text-xs text-fg-muted">
          Pendataan kode inventaris, bahan, aksara (Pegon/Arab/Jawi/Carakan), kondisi fisik,
          kolofon, dan tingkat akses publik/peneliti.
        </p>
      </div>

      <InventarisManagerClient
        initialItems={items}
        ulamaOptions={ulamaOptions}
        isDatabaseLive={source === 'database'}
      />
    </div>
  );
}
