'use client';

import { useMemo, useState, useTransition } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Download,
  KeyRound,
  PlugZap,
  Plus,
  RefreshCw,
  Save,
  ScrollText,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  activateAiProviderProfileAction,
  deleteAiProviderProfileAction,
  saveAiProviderProfileAction,
  testAiProfileConnectionAction,
} from '@/app/admin/settings/ai/actions';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { AI_PROVIDER_PRESETS, formatMicroUsd, isLikelyVisionModel } from '@/lib/ai/presets';
import type { AiAnalyticsBundle, AiProfileSummary } from '@/lib/services/ai-ops';
import { escapeCsvCell } from '@/lib/ui/csv';

const AiAnalyticsCharts = dynamic(
  () => import('./AiAnalyticsCharts').then((m) => m.AiAnalyticsCharts),
  {
    ssr: false,
    loading: () => (
      <div className="skeleton-shimmer h-[290px] w-full rounded-2xl border border-line" />
    ),
  },
);

type AiTab = 'providers' | 'analytics' | 'logs' | 'security';

interface AiSettingsClientProps {
  initialProfiles: AiProfileSummary[];
  initialAnalytics: AiAnalyticsBundle;
  hasEncryptionKey?: boolean;
}

interface ModelPickerProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  models: string[];
  placeholder: string;
  hint?: string;
}

function SearchableModelPicker({
  label,
  value,
  onChange,
  models,
  placeholder,
  hint,
}: ModelPickerProps) {
  const [filter, setFilter] = useState('');
  const [open, setOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const list = q ? models.filter((m) => m.toLowerCase().includes(q)) : models;
    return list.slice(0, 60);
  }, [filter, models]);

  return (
    <div className="relative">
      <label className="mb-1 flex items-center justify-between gap-2 text-xs font-semibold text-fg-secondary">
        <span>{label}</span>
        {models.length > 0 ? (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="text-[10.5px] font-semibold text-brand hover:underline"
          >
            {open ? 'Tutup List' : `Pilih dari ${models.length} model`}
          </button>
        ) : null}
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => {
          if (models.length > 0) setOpen(true);
        }}
        placeholder={placeholder}
        className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 font-mono text-xs text-fg placeholder:text-fg-muted outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
      />
      {open && models.length > 0 ? (
        <div className="absolute right-0 left-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-line bg-surface shadow-xl">
          <div className="relative border-b border-line p-2">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-3.5 w-3.5 -translate-y-1/2 text-fg-muted" />
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Saring daftar model..."
              className="h-8 w-full rounded-lg border border-line bg-surface-soft pr-2 pl-8 text-xs text-fg outline-none focus:border-brand"
            />
          </div>
          <ul className="max-h-56 overflow-y-auto p-1 text-xs">
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-fg-muted">Tidak ada model yang cocok.</li>
            ) : (
              filtered.map((modelId) => {
                const isVision = isLikelyVisionModel(modelId);
                return (
                  <li key={modelId}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(modelId);
                        setOpen(false);
                        setFilter('');
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left font-mono text-[11.5px] transition hover:bg-surface-elevated ${
                        value === modelId ? 'bg-brand-soft font-semibold text-brand' : 'text-fg'
                      }`}
                    >
                      <span className="truncate">{modelId}</span>
                      {isVision ? (
                        <span className="shrink-0 rounded bg-accent-gold-soft px-1.5 py-0.5 font-sans text-[9.5px] font-bold text-accent-gold">
                          Vision
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      ) : null}
      {hint ? <p className="mt-1 text-[10.5px] text-fg-muted">{hint}</p> : null}
    </div>
  );
}

export function AiSettingsClient({
  initialProfiles,
  initialAnalytics,
  hasEncryptionKey = true,
}: AiSettingsClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<AiTab>('providers');
  const [isPending, startTransition] = useTransition();
  const [detecting, setDetecting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AiProfileSummary | null>(null);

  const initialSelected =
    initialProfiles.find((p) => p.isActive) ?? initialProfiles[0] ?? null;

  const [editingId, setEditingId] = useState<string | undefined>(initialSelected?.id);
  const [preset, setPreset] = useState(initialSelected?.preset ?? 'custom');
  const [name, setName] = useState(initialSelected?.name ?? '');
  const [baseUrl, setBaseUrl] = useState(initialSelected?.baseUrl ?? '');
  const [modelName, setModelName] = useState(initialSelected?.modelName ?? '');
  const [fallbackModelName, setFallbackModelName] = useState(
    initialSelected?.fallbackModelName ?? '',
  );
  const [visionModelName, setVisionModelName] = useState(
    initialSelected?.visionModelName ?? '',
  );
  const [apiKey, setApiKey] = useState('');
  const [maxTokensPerReq, setMaxTokensPerReq] = useState(
    String(initialSelected?.maxTokensPerReq ?? 8192),
  );
  const [dailyQuotaPerUser, setDailyQuotaPerUser] = useState(
    String(initialSelected?.dailyQuotaPerUser ?? 25),
  );
  const [temperaturePct, setTemperaturePct] = useState(initialSelected?.temperaturePct ?? 20);
  const [timeoutMs, setTimeoutMs] = useState(String(initialSelected?.timeoutMs ?? 90000));
  const [inputPriceCents, setInputPriceCents] = useState(
    String(initialSelected?.inputPriceCentsPer1m ?? 15),
  );
  const [outputPriceCents, setOutputPriceCents] = useState(
    String(initialSelected?.outputPriceCentsPer1m ?? 60),
  );
  const [enableTranslate, setEnableTranslate] = useState(
    initialSelected?.enableTranslate ?? true,
  );
  const [enableDiacritize, setEnableDiacritize] = useState(
    initialSelected?.enableDiacritize ?? true,
  );
  const [enableOcr, setEnableOcr] = useState(initialSelected?.enableOcr ?? true);
  const [makeActive, setMakeActive] = useState(initialSelected ? initialSelected.isActive : true);
  const [availableModels, setAvailableModels] = useState<string[]>(
    initialSelected?.cachedModels ?? [],
  );

  // Logs filter state
  const [logQuery, setLogQuery] = useState('');
  const [logFeature, setLogFeature] = useState<'all' | 'translate' | 'diacritize' | 'ocr'>('all');
  const [logStatus, setLogStatus] = useState<'all' | 'ok' | 'error'>('all');

  const selectedProfile = initialProfiles.find((p) => p.id === editingId) ?? null;

  function loadProfileIntoForm(profile: AiProfileSummary): void {
    setEditingId(profile.id);
    setPreset(profile.preset);
    setName(profile.name);
    setBaseUrl(profile.baseUrl);
    setModelName(profile.modelName);
    setFallbackModelName(profile.fallbackModelName ?? '');
    setVisionModelName(profile.visionModelName ?? '');
    setApiKey('');
    setMaxTokensPerReq(String(profile.maxTokensPerReq));
    setDailyQuotaPerUser(String(profile.dailyQuotaPerUser));
    setTemperaturePct(profile.temperaturePct);
    setTimeoutMs(String(profile.timeoutMs));
    setInputPriceCents(String(profile.inputPriceCentsPer1m));
    setOutputPriceCents(String(profile.outputPriceCentsPer1m));
    setEnableTranslate(profile.enableTranslate);
    setEnableDiacritize(profile.enableDiacritize);
    setEnableOcr(profile.enableOcr);
    setMakeActive(profile.isActive);
    setAvailableModels(profile.cachedModels);
  }

  function startNewProfile(): void {
    setEditingId(undefined);
    setPreset('custom');
    setName('');
    setBaseUrl('');
    setModelName('');
    setFallbackModelName('');
    setVisionModelName('');
    setApiKey('');
    setMaxTokensPerReq('8192');
    setDailyQuotaPerUser('25');
    setTemperaturePct(20);
    setTimeoutMs('90000');
    setInputPriceCents('0');
    setOutputPriceCents('0');
    setEnableTranslate(true);
    setEnableDiacritize(true);
    setEnableOcr(true);
    setMakeActive(initialProfiles.length === 0);
    setAvailableModels([]);
  }

  function applyPreset(presetId: string): void {
    setPreset(presetId);
    const p = AI_PROVIDER_PRESETS.find((item) => item.id === presetId);
    if (!p) return;
    if (p.baseUrl) setBaseUrl(p.baseUrl);
    if (p.defaultTextModel) setModelName(p.defaultTextModel);
    if (p.id === 'custom') {
      setVisionModelName('');
    } else if (p.defaultVisionModel !== undefined) {
      setVisionModelName(p.defaultVisionModel);
    }
    if (!editingId && !name.trim()) setName(p.label.split(' (')[0] ?? p.label);
  }

  async function handleDetectModels(): Promise<void> {
    setDetecting(true);
    try {
      const res = await fetch('/api/admin/ai/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileId: editingId,
          baseUrl,
          apiKey: apiKey.trim() || undefined,
        }),
      });
      const json = (await res.json()) as { models?: string[]; error?: string };
      if (!res.ok || !json.models) {
        toast.error(json.error ?? 'Gagal mendeteksi model dari provider.');
        return;
      }
      setAvailableModels(json.models);

      // Clear stale preset Vision model if it does not exist on this provider
      const detectedSet = new Set(json.models);
      if (visionModelName.trim() && !detectedSet.has(visionModelName.trim())) {
        setVisionModelName('');
        toast.warning(
          `Model Vision sebelumnya ("${visionModelName.trim()}") tidak tersedia di provider ini dan otomatis dikosongkan. Pilih model dari daftar atau biarkan kosong untuk mengikuti Model Teks Utama.`,
        );
      } else {
        toast.success(`Berhasil mendeteksi ${json.models.length} model dari provider!`);
      }
    } catch {
      toast.error('Tidak dapat menghubungi server deteksi model.');
    } finally {
      setDetecting(false);
    }
  }

  function handleSave(): void {
    startTransition(async () => {
      const res = await saveAiProviderProfileAction({
        id: editingId,
        name,
        preset,
        baseUrl,
        modelName,
        fallbackModelName: fallbackModelName.trim() || null,
        visionModelName: visionModelName.trim() || null,
        apiKey: apiKey.trim() || undefined,
        maxTokensPerReq: Number(maxTokensPerReq) || 8192,
        dailyQuotaPerUser: Number(dailyQuotaPerUser) || 25,
        temperaturePct,
        timeoutMs: Number(timeoutMs) || 90000,
        inputPriceCentsPer1m: Number(inputPriceCents) || 0,
        outputPriceCentsPer1m: Number(outputPriceCents) || 0,
        cachedModels: availableModels,
        enableTranslate,
        enableDiacritize,
        enableOcr,
        makeActive,
      });
      if (res.ok) {
        toast.success(res.message);
        setApiKey('');
        if (res.id) setEditingId(res.id);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleActivate(id: string): void {
    startTransition(async () => {
      const res = await activateAiProviderProfileAction(id);
      if (res.ok) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleDeleteConfirm(): void {
    if (!deleteTarget) return;
    startTransition(async () => {
      const res = await deleteAiProviderProfileAction(deleteTarget.id);
      setDeleteTarget(null);
      if (res.ok) {
        toast.success(res.message);
        if (editingId === deleteTarget.id) startNewProfile();
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleTest(profileId?: string): void {
    startTransition(async () => {
      const res = await testAiProfileConnectionAction(profileId);
      if (res.ok) toast.success(res.message);
      else toast.error(res.message);
    });
  }

  // Keep ALL detected models selectable for Vision OCR, prioritizing likely vision models on top
  const visionCandidates = useMemo(() => {
    const likely: string[] = [];
    const others: string[] = [];
    for (const m of availableModels) {
      if (isLikelyVisionModel(m)) likely.push(m);
      else others.push(m);
    }
    return [...likely, ...others];
  }, [availableModels]);

  const filteredLogs = useMemo(() => {
    const q = logQuery.trim().toLowerCase();
    return initialAnalytics.recentLogs.filter((l) => {
      if (logFeature !== 'all' && l.feature !== logFeature) return false;
      if (logStatus !== 'all' && l.status !== logStatus) return false;
      if (!q) return true;
      return (
        l.userName.toLowerCase().includes(q) ||
        l.modelUsed.toLowerCase().includes(q) ||
        (l.bookId ?? '').toLowerCase().includes(q)
      );
    });
  }, [initialAnalytics.recentLogs, logFeature, logQuery, logStatus]);

  function exportLogsCsv(): void {
    const header = [
      'Waktu',
      'Pengguna',
      'Fitur',
      'Model',
      'Prompt Tokens',
      'Completion Tokens',
      'Total Tokens',
      'Latensi (ms)',
      'Status',
      'Estimasi Biaya (USD)',
    ];
    const rows = filteredLogs.map((l) => [
      escapeCsvCell(l.createdAt),
      escapeCsvCell(l.userName),
      escapeCsvCell(l.feature),
      escapeCsvCell(l.modelUsed),
      escapeCsvCell(String(l.promptTokens)),
      escapeCsvCell(String(l.completionTokens)),
      escapeCsvCell(String(l.totalTokens)),
      escapeCsvCell(String(l.latencyMs)),
      escapeCsvCell(l.status),
      escapeCsvCell(formatMicroUsd(l.estimatedCostMicroUsd)),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-usage-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      {!hasEncryptionKey ? (
        <div className="rounded-2xl border border-amber-300/70 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="space-y-1">
              <p className="font-semibold">
                Master key enkripsi <code className="font-mono">APP_ENCRYPTION_KEY</code> belum
                diatur di <code className="font-mono">.env</code>
              </p>
              <p className="text-[11px] opacity-90">
                Tambahkan 64 karakter hex hasil{' '}
                <code className="rounded bg-black/10 px-1.5 py-0.5 font-mono">
                  openssl rand -hex 32
                </code>{' '}
                ke <code className="font-mono">.env</code> lalu restart server agar API Key dapat
                disimpan terenkripsi AES-256-GCM.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {/* Tab Navigation */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-line bg-surface p-1.5 shadow-xs">
        {(
          [
            { id: 'providers', label: 'Provider & Model', icon: Sparkles },
            { id: 'analytics', label: 'Grafik & Analitik', icon: BarChart3 },
            { id: 'logs', label: `Log Penggunaan (${initialAnalytics.recentLogs.length})`, icon: ScrollText },
            { id: 'security', label: 'Keamanan & Kuota', icon: ShieldCheck },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-brand text-brand-fg shadow-xs'
                  : 'text-fg-secondary hover:bg-surface-elevated hover:text-fg'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: MULTI-PROFILE PROVIDERS & AUTO-DETECT MODELS */}
      {tab === 'providers' ? (
        <div className="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
          {/* Left Profile Switcher */}
          <aside className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-semibold text-fg">Profil Provider</h2>
              <button
                type="button"
                onClick={startNewProfile}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full bg-brand px-3 text-[11px] font-semibold text-brand-fg transition hover:bg-brand-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                Baru
              </button>
            </div>

            {initialProfiles.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line bg-surface p-4 text-xs text-fg-muted">
                Belum ada profil AI tersimpan. Isi form di samping untuk menambahkan provider
                pertama.
              </div>
            ) : (
              <div className="space-y-2.5">
                {initialProfiles.map((p) => {
                  const isEditing = editingId === p.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => loadProfileIntoForm(p)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') loadProfileIntoForm(p);
                      }}
                      className={`cursor-pointer rounded-2xl border p-3.5 text-xs transition ${
                        isEditing
                          ? 'border-brand bg-brand-soft/45 shadow-xs'
                          : 'border-line bg-surface hover:border-line-strong'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-fg">{p.name}</p>
                          <p className="mt-0.5 truncate font-mono text-[10.5px] text-fg-muted">
                            Teks: {p.modelName}
                          </p>
                          <p className="truncate font-mono text-[10px] text-fg-muted/85">
                            Vision: {p.visionModelName || 'Ikut Model Teks'}
                          </p>
                        </div>
                        {p.isActive ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-700 px-2 py-0.5 text-[10px] font-bold text-white">
                            <CheckCircle2 className="h-3 w-3" />
                            Aktif
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-line pt-2 text-[10.5px]">
                        <span className="font-mono text-fg-muted">{p.apiKeyMasked}</span>
                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          {!p.isActive ? (
                            <button
                              type="button"
                              onClick={() => handleActivate(p.id)}
                              className="rounded-md border border-line bg-surface px-2 py-1 font-semibold text-brand transition hover:border-brand"
                            >
                              Aktifkan
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            aria-label={`Hapus profil ${p.name}`}
                            className="rounded-md p-1 text-fg-muted transition hover:bg-rose-500/15 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </aside>

          {/* Right Configuration Form */}
          <div className="space-y-4 rounded-2xl border border-line bg-surface p-5 text-xs shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div>
                <h2 className="font-serif text-xl font-semibold text-fg">
                  {editingId ? `Sunting: ${name || 'Profil AI'}` : 'Tambah Profil AI Baru'}
                </h2>
                <p className="text-[11px] text-fg-muted">
                  Pilih preset, deteksi daftar model langsung dari server, lalu simpan terenkripsi.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={detecting}
                onClick={() => void handleDetectModels()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Deteksi Model Otomatis
              </Button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-fg-secondary">
                  Preset Provider
                </label>
                <select
                  value={preset}
                  onChange={(e) => applyPreset(e.target.value)}
                  className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                >
                  {AI_PROVIDER_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-fg-secondary">
                  Nama Profil
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Misal: OpenRouter Utama"
                  className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-fg-secondary">
                  Base URL (HTTPS · Anti-SSRF)
                </label>
                <input
                  type="url"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://openrouter.ai/api/v1"
                  className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 font-mono text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center justify-between gap-2 font-semibold text-fg-secondary">
                  <span className="inline-flex items-center gap-1.5">
                    <KeyRound className="h-3.5 w-3.5" />
                    API Key
                  </span>
                  {selectedProfile?.apiKeyMasked ? (
                    <span className="font-mono text-[10.5px] font-normal text-brand">
                      Tersimpan: {selectedProfile.apiKeyMasked}
                    </span>
                  ) : null}
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  autoComplete="new-password"
                  placeholder={selectedProfile ? 'Kosongkan jika tidak diganti' : 'sk-...'}
                  className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 font-mono text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <SearchableModelPicker
                label="Model Teks & Terjemah"
                value={modelName}
                onChange={setModelName}
                models={availableModels}
                placeholder="Pilih atau ketik ID model"
                hint="Utama untuk terjemah & tasykil"
              />
              <SearchableModelPicker
                label="Model Cadangan (Fallback)"
                value={fallbackModelName}
                onChange={setFallbackModelName}
                models={availableModels}
                placeholder="opsional"
                hint="Dipakai bila model utama sibuk"
              />
              <div>
                <SearchableModelPicker
                  label="Model Vision OCR (Opsional)"
                  value={visionModelName}
                  onChange={setVisionModelName}
                  models={visionCandidates}
                  placeholder="Kosongkan = ikut Model Teks"
                  hint="Jika dikosongkan, OCR otomatis memakai Model Teks di sebelah kiri."
                />
                {visionModelName.trim() ? (
                  <button
                    type="button"
                    onClick={() => setVisionModelName('')}
                    className="mt-1 cursor-pointer text-[10.5px] font-semibold text-rose-600 hover:underline dark:text-rose-400"
                  >
                    Kosongkan (pakai Model Teks Utama)
                  </button>
                ) : null}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label className="mb-1 block font-semibold text-fg-secondary">Max Tokens/Req</label>
                <input
                  type="number"
                  min={256}
                  max={65536}
                  value={maxTokensPerReq}
                  onChange={(e) => setMaxTokensPerReq(e.target.value)}
                  className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand"
                />
                <p className="mt-1 text-[10px] text-fg-muted">
                  OCR otomatis memakai minimal 8192 token &amp; eskalasi hingga 32.768 bila perlu.
                </p>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-fg-secondary">Kuota/User/Hari</label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={dailyQuotaPerUser}
                  onChange={(e) => setDailyQuotaPerUser(e.target.value)}
                  className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-fg-secondary">
                  Temperature ({(temperaturePct / 100).toFixed(2)})
                </label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={temperaturePct}
                  onChange={(e) => setTemperaturePct(Number(e.target.value))}
                  className="mt-2.5 h-1.5 w-full accent-brand"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-fg-secondary">Input ¢ / 1M</label>
                <input
                  type="number"
                  min={0}
                  value={inputPriceCents}
                  onChange={(e) => setInputPriceCents(e.target.value)}
                  title="Harga input dalam sen USD per 1 juta token (15 = $0.15)"
                  className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-fg-secondary">Output ¢ / 1M</label>
                <input
                  type="number"
                  min={0}
                  value={outputPriceCents}
                  onChange={(e) => setOutputPriceCents(e.target.value)}
                  title="Harga output dalam sen USD per 1 juta token (60 = $0.60)"
                  className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-surface-soft p-3">
              <span className="text-[11px] font-bold tracking-wider text-fg-muted uppercase">
                Kill-Switch Fitur:
              </span>
              {(
                [
                  { label: 'Terjemah', checked: enableTranslate, set: setEnableTranslate },
                  { label: 'Tasykil Harakat', checked: enableDiacritize, set: setEnableDiacritize },
                  { label: 'Vision OCR', checked: enableOcr, set: setEnableOcr },
                ] as const
              ).map((sw) => (
                <label key={sw.label} className="flex cursor-pointer items-center gap-2 font-medium text-fg">
                  <input
                    type="checkbox"
                    checked={sw.checked}
                    onChange={(e) => sw.set(e.target.checked)}
                    className="h-4 w-4 accent-brand"
                  />
                  {sw.label}
                </label>
              ))}
              <label className="ml-auto flex cursor-pointer items-center gap-2 font-semibold text-brand">
                <input
                  type="checkbox"
                  checked={makeActive}
                  onChange={(e) => setMakeActive(e.target.checked)}
                  className="h-4 w-4 accent-brand"
                />
                Jadikan Profil Aktif
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Button type="button" variant="primary" size="sm" loading={isPending} onClick={handleSave}>
                <Save className="h-3.5 w-3.5" />
                Simpan Profil AI
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={isPending}
                onClick={() => handleTest(editingId)}
              >
                <PlugZap className="h-3.5 w-3.5" />
                Test Koneksi &amp; Latensi
              </Button>
              <div className="ml-auto w-32">
                <label className="sr-only">Timeout (ms)</label>
                <input
                  type="number"
                  min={5000}
                  max={120000}
                  value={timeoutMs}
                  onChange={(e) => setTimeoutMs(e.target.value)}
                  title="Timeout request dalam milidetik"
                  className="h-9 w-full rounded-lg border border-line bg-surface-soft px-2.5 text-right font-mono text-[11px] text-fg-muted outline-none focus:border-brand"
                />
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 2: ANALYTICS & CHARTS */}
      {tab === 'analytics' ? (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              {
                label: `Total Request (${initialAnalytics.days}h)`,
                value: initialAnalytics.totals.requests.toLocaleString('id-ID'),
                icon: Activity,
              },
              {
                label: 'Total Token',
                value: initialAnalytics.totals.tokens.toLocaleString('id-ID'),
                icon: Sparkles,
              },
              {
                label: 'Estimasi Biaya',
                value: formatMicroUsd(initialAnalytics.totals.costMicroUsd),
                icon: BarChart3,
              },
              {
                label: 'Rata-rata Latensi',
                value: `${initialAnalytics.totals.avgLatencyMs} ms`,
                icon: PlugZap,
              },
              {
                label: 'Tingkat Sukses',
                value: `${initialAnalytics.totals.successRatePct}%`,
                icon: CheckCircle2,
              },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div
                  key={kpi.label}
                  className="rounded-2xl border border-line bg-surface p-4 shadow-xs"
                >
                  <div className="flex items-center justify-between text-fg-muted">
                    <span className="text-[11px] font-medium">{kpi.label}</span>
                    <Icon className="h-4 w-4 text-accent-gold" />
                  </div>
                  <p className="mt-2 font-mono text-xl font-bold text-fg">{kpi.value}</p>
                </div>
              );
            })}
          </div>

          <AiAnalyticsCharts analytics={initialAnalytics} />

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
              <h3 className="font-serif mb-3 text-lg font-semibold text-fg">
                Model Paling Sering Dipakai
              </h3>
              {initialAnalytics.byModel.length === 0 ? (
                <p className="text-xs text-fg-muted">Belum ada data model.</p>
              ) : (
                <ul className="divide-y divide-line text-xs">
                  {initialAnalytics.byModel.map((m) => (
                    <li key={m.label} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="truncate font-mono font-medium text-fg">{m.label}</span>
                      <span className="shrink-0 text-fg-muted">
                        <strong className="text-fg">{m.requests}</strong> req ·{' '}
                        {m.tokens.toLocaleString('id-ID')} tok
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
              <h3 className="font-serif mb-3 text-lg font-semibold text-fg">
                Pengguna Teraktif
              </h3>
              {initialAnalytics.topUsers.length === 0 ? (
                <p className="text-xs text-fg-muted">Belum ada data pengguna.</p>
              ) : (
                <ul className="divide-y divide-line text-xs">
                  {initialAnalytics.topUsers.map((u) => (
                    <li key={u.userId} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="truncate font-semibold text-fg">{u.userName}</span>
                      <span className="shrink-0 text-fg-muted">
                        <strong className="text-fg">{u.requests}</strong> req ·{' '}
                        {formatMicroUsd(u.costMicroUsd)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 3: USAGE LOGS */}
      {tab === 'logs' ? (
        <div className="space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-fg-muted" />
              <input
                type="search"
                value={logQuery}
                onChange={(e) => setLogQuery(e.target.value)}
                placeholder="Cari pengguna, model, atau bookId..."
                className="h-9 w-full rounded-xl border border-line bg-surface-soft pr-3 pl-9 text-xs text-fg outline-none focus:border-brand"
              />
            </div>
            <select
              value={logFeature}
              onChange={(e) => setLogFeature(e.target.value as typeof logFeature)}
              className="h-9 rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg"
            >
              <option value="all">Semua Fitur</option>
              <option value="translate">Terjemah</option>
              <option value="diacritize">Tasykil</option>
              <option value="ocr">Vision OCR</option>
            </select>
            <select
              value={logStatus}
              onChange={(e) => setLogStatus(e.target.value as typeof logStatus)}
              className="h-9 rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg"
            >
              <option value="all">Semua Status</option>
              <option value="ok">Sukses (ok)</option>
              <option value="error">Gagal (error)</option>
            </select>
            <Button type="button" variant="outline" size="sm" onClick={exportLogsCsv}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-elevated text-[11px] font-semibold text-fg-secondary uppercase">
                <tr>
                  <th className="px-3 py-2.5">Waktu</th>
                  <th className="px-3 py-2.5">Pengguna</th>
                  <th className="px-3 py-2.5">Fitur</th>
                  <th className="px-3 py-2.5">Model</th>
                  <th className="px-3 py-2.5 text-right">Token</th>
                  <th className="px-3 py-2.5 text-right">Latensi</th>
                  <th className="px-3 py-2.5 text-right">Biaya</th>
                  <th className="px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-fg-muted">
                      Belum ada log pemakaian AI yang cocok dengan filter.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((l) => (
                    <tr key={l.id} className="transition hover:bg-surface-soft">
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-fg-muted">
                        {new Date(l.createdAt).toLocaleString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="px-3 py-2 font-medium text-fg">{l.userName}</td>
                      <td className="px-3 py-2">
                        <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10.5px] font-semibold text-brand">
                          {l.feature}
                        </span>
                      </td>
                      <td className="max-w-[200px] truncate px-3 py-2 font-mono text-[11px] text-fg-secondary">
                        {l.modelUsed}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-[11px]">
                        {l.totalTokens.toLocaleString('id-ID')}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-[11px] text-fg-muted">
                        {l.latencyMs > 0 ? `${l.latencyMs} ms` : '—'}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-[11px]">
                        {formatMicroUsd(l.estimatedCostMicroUsd)}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            l.status === 'ok'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {l.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* TAB 4: SECURITY OVERVIEW */}
      {tab === 'security' ? (
        <div className="max-w-3xl space-y-4">
          <div className="rounded-2xl border border-emerald-700/25 bg-brand-soft p-5 text-xs leading-relaxed text-fg">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
              <div className="space-y-2">
                <h3 className="font-serif text-lg font-semibold">Arsitektur Proteksi API AI</h3>
                <ul className="list-disc space-y-1.5 pl-4 text-fg-secondary">
                  <li>
                    <strong>AES-256-GCM Encryption at Rest:</strong> seluruh API key dienkripsi
                    memakai <code className="font-mono">APP_ENCRYPTION_KEY</code> di server dan
                    tidak pernah dikirim ulang ke browser dalam bentuk teks biasa.
                  </li>
                  <li>
                    <strong>Anti-SSRF + Validasi DNS:</strong> endpoint <code className="font-mono">Base URL</code>{' '}
                    dan deteksi <code className="font-mono">/models</code> wajib HTTPS serta
                    memblokir IP privat/localhost/metadata cloud.
                  </li>
                  <li>
                    <strong>RBAC Super Admin + MFA/2FA:</strong> hanya Level 100 dengan TOTP aktif
                    yang dapat membuat, menghapus, atau menguji profil provider.
                  </li>
                  <li>
                    <strong>Audit Log Penuh:</strong> setiap perubahan profil, aktivasi, dan
                    penghapusan dicatat permanen di <code className="font-mono">/admin/audit-logs</code>.
                  </li>
                  <li>
                    <strong>CSV Anti Formula-Injection:</strong> ekspor log dibersihkan lewat{' '}
                    <code className="font-mono">escapeCsvCell()</code>.
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Hapus Profil AI?"
        description={`Profil "${deleteTarget?.name ?? ''}" beserta API key terenkripsinya akan dihapus permanen.`}
        confirmLabel="Ya, Hapus Profil"
        tone="danger"
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
