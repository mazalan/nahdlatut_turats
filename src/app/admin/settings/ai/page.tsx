import { redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { AiSettingsClient } from '@/components/features/AiSettingsClient';
import { checkMenuPageAccess } from '@/lib/dal/rbac';
import { getMaskedAiConfig } from '@/lib/services/ai-provider';

export const dynamic = 'force-dynamic';

export default async function AdminAiSettingsPage() {
  const access = await checkMenuPageAccess('settings-ai');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/settings/ai');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Pengaturan AI" roleName={access.ctx.roleName} />;
  }
  const config = await getMaskedAiConfig();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-emerald-950 sm:text-3xl">
          Pengaturan AI Terjemah &amp; Tasykil
        </h1>
        <p className="mt-1 text-xs text-ink-500">
          Konfigurasi endpoint OpenAI-compatible khusus Super Admin (MFA/2FA wajib aktif).
        </p>
      </div>

      <AiSettingsClient initialConfig={config} />
    </div>
  );
}
