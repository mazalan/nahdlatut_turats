'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound, PlugZap, Save, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import {
  saveAiProviderConfigAction,
  testAiConnectionAction,
} from '@/app/admin/settings/ai/actions';
import { Button } from '@/components/ui/Button';
import type { MaskedAiConfig } from '@/lib/services/ai-provider';

interface AiSettingsClientProps {
  initialConfig: MaskedAiConfig | null;
}

export function AiSettingsClient({ initialConfig }: AiSettingsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState(initialConfig?.name ?? 'OpenAI-Compatible Provider');
  const [baseUrl, setBaseUrl] = useState(initialConfig?.baseUrl ?? 'https://api.openai.com/v1');
  const [modelName, setModelName] = useState(initialConfig?.modelName ?? 'gpt-4o-mini');
  const [visionModelName, setVisionModelName] = useState(initialConfig?.visionModelName ?? '');
  const [apiKey, setApiKey] = useState('');
  const [maxTokensPerReq, setMaxTokensPerReq] = useState(
    String(initialConfig?.maxTokensPerReq ?? 2000),
  );
  const [dailyQuotaPerUser, setDailyQuotaPerUser] = useState(
    String(initialConfig?.dailyQuotaPerUser ?? 25),
  );

  function handleSave(): void {
    startTransition(async () => {
      const res = await saveAiProviderConfigAction({
        name,
        baseUrl,
        modelName,
        visionModelName: visionModelName.trim() || null,
        apiKey: apiKey.trim() || undefined,
        maxTokensPerReq: Number(maxTokensPerReq) || 2000,
        dailyQuotaPerUser: Number(dailyQuotaPerUser) || 25,
      });
      if (res.ok) {
        toast.success(res.message);
        setApiKey('');
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleTest(): void {
    startTransition(async () => {
      const res = await testAiConnectionAction();
      if (res.ok) toast.success(res.message);
      else toast.error(res.message);
    });
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="rounded-xl border border-emerald-700/25 bg-brand-soft p-4 text-xs text-fg">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
          <div className="space-y-1">
            <strong>Proteksi Berlapis Aktif:</strong>
            <p className="text-fg-secondary">
              API key dienkripsi <strong>AES-256-GCM</strong> dengan master key{' '}
              <code className="font-mono">APP_ENCRYPTION_KEY</code> di server (tidak pernah dikirim
              ulang ke browser), <code className="font-mono">Base URL</code> wajib HTTPS &amp;
              dilindungi filter <strong>Anti-SSRF</strong>, dan perubahan dibatasi khusus{' '}
              <strong>Super Admin + MFA/2FA</strong>.
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4 rounded-2xl border border-line bg-surface p-5 text-xs shadow-xs sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-semibold text-fg-secondary">
              Nama Profil Provider
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-fg-secondary">
              Model ID (Teks &amp; Terjemah)
            </label>
            <input
              type="text"
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
              placeholder="gpt-4o-mini / deepseek-chat / gemini-2.5-flash"
              className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 font-mono text-fg placeholder:text-fg-muted outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block font-semibold text-fg-secondary">
            Model Vision OCR (Studio Digitalisasi — opsional)
          </label>
          <input
            type="text"
            value={visionModelName}
            onChange={(e) => setVisionModelName(e.target.value)}
            placeholder="gemini-2.5-flash / gpt-4o / qwen2.5-vl-72b-instruct"
            className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 font-mono text-fg placeholder:text-fg-muted outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
          />
          <p className="mt-1 text-[11px] text-fg-muted">
            Digunakan khusus oleh <strong>/admin/digitize</strong> untuk membaca scan kitab tua
            Arab, Pegon, dan Jawi menjadi teks terstruktur.
          </p>
        </div>

        <div>
          <label className="mb-1 block font-semibold text-fg-secondary">
            Base URL (OpenAI-Compatible, wajib HTTPS)
          </label>
          <input
            type="url"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://api.openai.com/v1"
            className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 font-mono text-fg placeholder:text-fg-muted outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
          />
        </div>

        <div>
          <label className="mb-1 flex flex-wrap items-center justify-between gap-1 font-semibold text-fg-secondary">
            <span className="inline-flex items-center gap-1.5">
              <KeyRound className="h-3.5 w-3.5" />
              API Key
            </span>
            {initialConfig?.apiKeyMasked ? (
              <span className="font-mono text-[11px] font-normal text-brand">
                Tersimpan: {initialConfig.apiKeyMasked}
              </span>
            ) : null}
          </label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            autoComplete="new-password"
            placeholder={
              initialConfig
                ? 'Kosongkan bila tidak ingin mengganti API Key yang tersimpan'
                : 'sk-...'
            }
            className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 font-mono text-fg placeholder:text-fg-muted outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-semibold text-fg-secondary">
              Max Tokens per Request
            </label>
            <input
              type="number"
              min={256}
              max={16000}
              value={maxTokensPerReq}
              onChange={(e) => setMaxTokensPerReq(e.target.value)}
              className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-fg outline-none focus:border-brand"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-fg-secondary">
              Kuota Harian per User Login
            </label>
            <input
              type="number"
              min={1}
              max={500}
              value={dailyQuotaPerUser}
              onChange={(e) => setDailyQuotaPerUser(e.target.value)}
              className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-fg outline-none focus:border-brand"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 border-t border-line pt-4">
          <Button loading={isPending} onClick={handleSave}>
            <Save className="h-4 w-4" />
            Simpan &amp; Enkripsi
          </Button>
          <Button variant="outline" disabled={isPending || !initialConfig} onClick={handleTest}>
            <PlugZap className="h-4 w-4" />
            Test Koneksi
          </Button>
        </div>
      </div>
    </div>
  );
}
