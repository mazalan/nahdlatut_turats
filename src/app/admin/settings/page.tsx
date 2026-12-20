import { redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { SiteSettingsClient } from '@/components/features/SiteSettingsClient';
import { checkMenuPageAccess } from '@/lib/dal/rbac';
import { getSiteSettings } from '@/lib/dal/settings';
import { getPublicStorageSummary } from '@/lib/storage/config';

export const dynamic = 'force-dynamic';

export default async function AdminSiteSettingsPage() {
  const access = await checkMenuPageAccess('site-settings');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/settings');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Pengaturan Situs" roleName={access.ctx.roleName} />;
  }

  const [settings, storage] = await Promise.all([
    getSiteSettings({ fresh: true }),
    getPublicStorageSummary(),
  ]);

  return (
    <div className="space-y-5">
      <div className="border-b border-line pb-4">
        <p className="text-[11px] font-bold tracking-wider text-accent-gold uppercase">
          Kontrol Penuh · Zero Code-Touch
        </p>
        <h1 className="font-serif text-2xl font-semibold text-fg sm:text-3xl">
          Pengaturan Situs &amp; Sistem
        </h1>
        <p className="mt-1 text-xs text-fg-muted">
          Kelola identitas, layout Beranda &amp; slider kitab, pagination Wacana, tipografi default,
          penyimpanan Lokal ↔ Cloudflare R2, serta SEO langsung dari aplikasi.
        </p>
      </div>

      <SiteSettingsClient initialSettings={settings} initialStorage={storage} />
    </div>
  );
}
