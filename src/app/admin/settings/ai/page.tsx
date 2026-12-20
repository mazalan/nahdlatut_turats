import { AiSettingsClient } from '@/components/features/AiSettingsClient';
import { getMaskedAiConfig } from '@/lib/services/ai-provider';

export const dynamic = 'force-dynamic';

export default async function AdminAiSettingsPage() {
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
