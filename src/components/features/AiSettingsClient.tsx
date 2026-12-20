'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound, PlugZap, Save, ShieldAlert } from 'lucide-react';
import {
  saveAiProviderConfigAction,
  testAiConnectionAction,
} from '@/app/admin/settings/ai/actions';
import type { MaskedAiConfig } from '@/lib/services/ai-provider';

interface AiSettingsClientProps {
  initialConfig: MaskedAiConfig | null;
}

export function AiSettingsClient({ initialConfig }: AiSettingsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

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
    setFeedback(null);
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
      setFeedback(res);
      if (res.ok) {
        setApiKey('');
        router.refresh();
      }
    });
  }

  function handleTest(): void {
    setFeedback(null);
    startTransition(async () => {
      const res = await testAiConnectionAction();
      setFeedback(res);
    });
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="rounded-xl border border-emerald-300 bg-emerald-soft/45 p-4 text-xs text-emerald-950">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-emerald-900" />
          <div className="space-y-1">
            <strong>Proteksi Berlapis Aktif:</strong>
            <p className="text-ink-700">
              API key dienkripsi <strong>AES-256-GCM</strong> dengan master key{' '}
              <code>APP_ENCRYPTION_KEY</code> di server (tidak pernah dikirim ulang ke browser),{' '}
              <code>Base URL</code> wajib HTTPS &amp; dilindungi filter <strong>Anti-SSRF</strong>,
              dan perubahan dibatasi khusus <strong>Super Admin + MFA/2FA</strong>.
            </p>
          </div>
        </div>
      </div>

      {feedback ? (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-red-300 bg-red-50 text-red-800'
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      <div className="space-y-4 rounded-2xl border border-parchment-300 bg-white p-6 text-xs shadow-xs">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-semibold text-ink-700">Nama Profil Provider</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 w-full rounded-lg border border-parchment-300 px-3 outline-none focus:border-emerald-700"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-ink-700">Model ID (Teks &amp; Terjemah)</label>
            <input
              type="text"
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
              placeholder="gpt-4o-mini / deepseek-chat / gemini-2.5-flash"
              className="h-10 w-full rounded-lg border border-parchment-300 px-3 font-mono outline-none focus:border-emerald-700"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block font-semibold text-ink-700">
            Model Vision OCR (Studio Digitalisasi — opsional)
          </label>
          <input
            type="text"
            value={visionModelName}
            onChange={(e) => setVisionModelName(e.target.value)}
            placeholder="gemini-2.5-flash / gpt-4o / qwen2.5-vl-72b-instruct (kosong = pakai Model ID di atas)"
            className="h-10 w-full rounded-lg border border-parchment-300 px-3 font-mono outline-none focus:border-emerald-700"
          />
          <p className="mt-1 text-[11px] text-ink-500">
            Digunakan khusus oleh <strong>/admin/digitize</strong> untuk membaca scan kitab tua
            Arab, Pegon, dan Jawi menjadi teks terstruktur.
          </p>
        </div>

        <div>
          <label className="mb-1 block font-semibold text-ink-700">
            Base URL (OpenAI-Compatible, wajib HTTPS)
          </label>
          <input
            type="url"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://api.openai.com/v1"
            className="h-10 w-full rounded-lg border border-parchment-300 px-3 font-mono outline-none focus:border-emerald-700"
          />
        </div>

        <div>
          <label className="mb-1 flex items-center justify-between font-semibold text-ink-700">
            <span className="inline-flex items-center gap-1.5">
              <KeyRound className="h-3.5 w-3.5" />
              API Key
            </span>
            {initialConfig?.apiKeyMasked ? (
              <span className="font-mono text-[11px] font-normal text-emerald-800">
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
            className="h-10 w-full rounded-lg border border-parchment-300 px-3 font-mono outline-none focus:border-emerald-700"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-semibold text-ink-700">Max Tokens per Request</label>
            <input
              type="number"
              min={256}
              max={16000}
              value={maxTokensPerReq}
              onChange={(e) => setMaxTokensPerReq(e.target.value)}
              className="h-10 w-full rounded-lg border border-parchment-300 px-3 outline-none focus:border-emerald-700"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-ink-700">
              Kuota Harian per User Login
            </label>
            <input
              type="number"
              min={1}
              max={500}
              value={dailyQuotaPerUser}
              onChange={(e) => setDailyQuotaPerUser(e.target.value)}
              className="h-10 w-full rounded-lg border border-parchment-300 px-3 outline-none focus:border-emerald-700"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 border-t border-parchment-200 pt-4">
          <button
            type="button"
            disabled={isPending}
            onClick={handleSave}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-900 px-5 font-semibold text-parchment-50 hover:bg-emerald-800 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {isPending ? 'Menyimpan…' : 'Simpan & Enkripsi'}
          </button>
          <button
            type="button"
            disabled={isPending || !initialConfig}
            onClick={handleTest}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-parchment-300 bg-parchment-50 px-4 font-semibold text-emerald-950 hover:bg-parchment-100 disabled:opacity-50"
          >
            <PlugZap className="h-4 w-4" />
            Test Koneksi
          </button>
        </div>
      </div>
    </div>
  );
}
