import { redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { AiSettingsClient } from '@/components/features/AiSettingsClient';
import { checkMenuPageAccess } from '@/lib/dal/rbac';
import { getAiAnalyticsAndLogs, listAiProfiles } from '@/lib/services/ai-ops';

export const dynamic = 'force-dynamic';

export default async function AdminAiSettingsPage() {
  const access = await checkMenuPageAccess('settings-ai');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/settings/ai');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Pengaturan AI" roleName={access.ctx.roleName} />;
  }

  const [profiles, analytics] = await Promise.all([
    listAiProfiles(),
    getAiAnalyticsAndLogs(30),
  ]);

  return (
    <div className="space-y-5">
      <div className="border-b border-line pb-4">
        <p className="text-[11px] font-bold tracking-wider text-accent-gold uppercase">
          AI Operations Center · Super Admin &amp; MFA
        </p>
        <h1 className="font-serif text-2xl font-semibold text-fg sm:text-3xl">
          Manajemen API AI, Model &amp; Analitik
        </h1>
        <p className="mt-1 text-xs text-fg-muted">
          Multi-profil OpenAI-compatible, deteksi model otomatis, estimasi biaya, kill-switch
          fitur, grafik pemakaian, dan log audit penuh.
        </p>
      </div>

      <AiSettingsClient
        initialProfiles={profiles}
        initialAnalytics={analytics}
        hasEncryptionKey={Boolean(process.env.APP_ENCRYPTION_KEY?.trim())}
      />
    </div>
  );
}
