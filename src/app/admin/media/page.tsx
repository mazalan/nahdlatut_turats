import { redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { MediaLibraryClient } from '@/components/features/MediaLibraryClient';
import { getAdminMediaAssets } from '@/lib/dal/cms';
import { checkMenuPageAccess } from '@/lib/dal/rbac';

export const dynamic = 'force-dynamic';

export default async function AdminMediaPage() {
  const access = await checkMenuPageAccess('media');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/media');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Media Library" roleName={access.ctx.roleName} />;
  }
  const { source, r2Configured, assets } = await getAdminMediaAssets();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-emerald-950 sm:text-3xl">
          Media Library (Cloudflare R2)
        </h1>
        <p className="mt-1 text-xs text-ink-500">
          Penyimpanan non-executable ber-UUID dengan verifikasi <strong>magic bytes</strong> di sisi
          server.
        </p>
      </div>

      <MediaLibraryClient initialAssets={assets} r2Configured={r2Configured} source={source} />
    </div>
  );
}
