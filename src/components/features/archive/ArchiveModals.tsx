'use client';

import { useState, useTransition } from 'react';
import {
  Check,
  FileText,
  Globe,
  Loader2,
  Lock,
  Plus,
  Settings,
  Shield,
  Trash2,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  createArchiveFolderAction,
  sendArchiveItemsToDigitizeAction,
  updateArchiveSettingsAction,
  updateArchiveSharingAction,
} from '@/app/admin/arsip/actions';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import type {
  ArchiveSettingsDTO,
  ArchiveShareDTO,
  ArchiveShareOptionRole,
  ArchiveShareOptionUser,
} from '@/lib/dal/archive';
import type {
  ArchiveObjectType,
  ArchiveScriptType,
  ArchiveSharePermission,
  ArchiveVisibility,
} from '@/db/schema';
import { formatArchiveBytes } from '@/lib/archive/utils';
import { MAKTABAH_CATEGORIES } from '@/lib/maktabah/categories';

export const OBJECT_TYPE_LABELS: Readonly<Record<ArchiveObjectType, string>> = {
  manuscript: 'Manuskrip Kuno',
  printed_book: 'Kitab Cetak Tua',
  document: 'Piagam / Surat',
  photo: 'Foto Sejarah / Tokoh',
  inscription: 'Prasasti / Makam',
  other: 'Temuan Lainnya',
};

export const SCRIPT_TYPE_LABELS: Readonly<Record<ArchiveScriptType, string>> = {
  arab: 'Arab',
  pegon: 'Pegon',
  jawi: 'Jawi',
  latin: 'Latin',
  mixed: 'Campuran',
  none: 'Tanpa Teks',
};

export const VISIBILITY_META: Readonly<
  Record<ArchiveVisibility, { label: string; short: string; className: string }>
> = {
  private: {
    label: 'Pribadi (Hanya Saya)',
    short: 'Pribadi',
    className:
      'bg-slate-200/80 text-slate-800 dark:bg-slate-700/70 dark:text-slate-100',
  },
  team: {
    label: 'Tim Nahdlatut Turats',
    short: 'Tim NT',
    className:
      'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200',
  },
  role_level: {
    label: 'Level Role Minimum',
    short: 'Level+',
    className:
      'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200',
  },
  shared: {
    label: 'Berbagi Khusus',
    short: 'Khusus',
    className:
      'bg-sky-100 text-sky-900 dark:bg-sky-500/20 dark:text-sky-200',
  },
};

interface CreateFolderModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  parentId: string | null;
  canPickTeam: boolean;
  teamMinRoleLevel: number;
  onCreated: () => void;
}

export function CreateFolderModal({
  open,
  onOpenChange,
  parentId,
  canPickTeam,
  teamMinRoleLevel,
  onCreated,
}: CreateFolderModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<ArchiveVisibility>('private');
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent): void {
    e.preventDefault();
    startTransition(async () => {
      const res = await createArchiveFolderAction({
        parentId,
        name,
        description,
        visibility,
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      setName('');
      setDescription('');
      setVisibility('private');
      onOpenChange(false);
      onCreated();
    });
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Buat Folder Arsip Baru">
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <label className="block font-semibold text-fg-secondary">
          Nama Folder
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Misal: Koleksi KH. Ahmad - Rembang"
            className="mt-1 h-10 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
          />
        </label>
        <label className="block font-semibold text-fg-secondary">
          Keterangan Lokasi / Koleksi (opsional)
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Catatan singkat tentang asal koleksi atau isi folder..."
            className="mt-1 w-full rounded-xl border border-line bg-surface-soft p-3 font-normal text-fg outline-none focus:border-brand"
          />
        </label>
        <label className="block font-semibold text-fg-secondary">
          Privasi Awal Folder
          <select
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as ArchiveVisibility)}
            className="mt-1 h-10 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
          >
            <option value="private">Pribadi (Hanya saya &amp; Super Admin)</option>
            {canPickTeam ? (
              <option value="team">
                Tim Nahdlatut Turats (Level {teamMinRoleLevel}+, non-kontributor)
              </option>
            ) : null}
          </select>
        </label>
        <div className="flex justify-end gap-2 border-t border-line pt-3">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button type="submit" loading={pending}>
            Buat Folder
          </Button>
        </div>
      </form>
    </Modal>
  );
}

interface BatchUploadModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  folderId: string | null;
  settings: ArchiveSettingsDTO;
  canPickTeam: boolean;
  onUploaded: () => void;
}

export function BatchUploadModal({
  open,
  onOpenChange,
  folderId,
  settings,
  canPickTeam,
  onUploaded,
}: BatchUploadModalProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [description, setDescription] = useState('');
  const [objectType, setObjectType] = useState<ArchiveObjectType>('manuscript');
  const [scriptType, setScriptType] = useState<ArchiveScriptType>('arab');
  const [collectorName, setCollectorName] = useState('');
  const [estimatedPeriod, setEstimatedPeriod] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [visibility, setVisibility] = useState<ArchiveVisibility>('private');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number; name: string } | null>(
    null,
  );

  function addFiles(fileList: FileList | null): void {
    const incoming = Array.from(fileList ?? []);
    if (incoming.length === 0) return;
    setFiles((prev) => [...prev, ...incoming].slice(0, 100));
  }

  async function handleStartUpload(): Promise<void> {
    if (files.length === 0) {
      toast.error('Pilih minimal 1 berkas foto atau PDF terlebih dahulu.');
      return;
    }
    setUploading(true);
    let okCount = 0;
    let failCount = 0;
    for (let i = 0; i < files.length; i += 1) {
      const f = files[i]!;
      setProgress({ current: i + 1, total: files.length, name: f.name });
      try {
        const fd = new FormData();
        fd.append('file', f);
        if (folderId) fd.append('folderId', folderId);
        fd.append('description', description);
        fd.append('objectType', objectType);
        fd.append('scriptType', scriptType);
        fd.append('collectorName', collectorName);
        fd.append('estimatedPeriod', estimatedPeriod);
        fd.append('tags', tagsText);
        fd.append('visibility', visibility);

        const res = await fetch('/api/arsip/upload', { method: 'POST', body: fd });
        const json = (await res.json()) as { ok?: boolean; error?: string };
        if (!res.ok || !json.ok) {
          throw new Error(json.error ?? `Gagal mengunggah ${f.name}`);
        }
        okCount += 1;
      } catch (err: unknown) {
        failCount += 1;
        toast.error(err instanceof Error ? err.message : `Gagal mengunggah ${f.name}`);
      }
    }
    setUploading(false);
    setProgress(null);
    if (okCount > 0) {
      toast.success(
        failCount > 0
          ? `${okCount} berkas tersimpan (Master + WebP Q${settings.previewWebpQuality}), ${failCount} gagal.`
          : `${okCount} berkas berhasil diarsipkan (Master asli aman + Preview WebP tajam).`,
      );
      setFiles([]);
      setDescription('');
      setTagsText('');
      onOpenChange(false);
      onUploaded();
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!uploading) onOpenChange(next);
      }}
      title="Unggah Temuan ke Brankas Arsip"
    >
      <div className="space-y-4 text-xs">
        <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-gold-400/70 bg-surface-soft p-5 text-center transition hover:border-brand">
          <UploadCloud className="h-7 w-7 text-brand" />
          <span className="font-semibold text-fg">
            Klik atau jatuhkan banyak foto / PDF sekaligus
          </span>
          <span className="text-[11px] text-fg-muted">
            JPG, PNG, WebP, TIFF, HEIC, AVIF, atau PDF · Maks {settings.maxFileSizeMb} MB/berkas ·
            Master asli disimpan utuh + Preview WebP Q{settings.previewWebpQuality} (4:4:4)
          </span>
          <input
            type="file"
            multiple
            accept="image/*,application/pdf,.heic,.tif,.tiff"
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </label>

        {files.length > 0 ? (
          <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-xl border border-line bg-surface-soft p-2.5">
            {files.map((f, idx) => (
              <div
                key={`${f.name}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-lg bg-surface px-2.5 py-1.5"
              >
                <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                  {f.type === 'application/pdf' ? (
                    <FileText className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                  ) : null}
                  <span className="truncate font-medium text-fg">{f.name}</span>
                </span>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-mono text-[10.5px] text-fg-muted">
                    {formatArchiveBytes(f.size)}
                  </span>
                  {!uploading ? (
                    <button
                      type="button"
                      onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-fg-muted hover:text-rose-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block font-semibold text-fg-secondary">
            Jenis Temuan
            <select
              value={objectType}
              onChange={(e) => setObjectType(e.target.value as ArchiveObjectType)}
              className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
            >
              {(Object.keys(OBJECT_TYPE_LABELS) as ArchiveObjectType[]).map((k) => (
                <option key={k} value={k}>
                  {OBJECT_TYPE_LABELS[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="block font-semibold text-fg-secondary">
            Aksara Dominan
            <select
              value={scriptType}
              onChange={(e) => setScriptType(e.target.value as ArchiveScriptType)}
              className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
            >
              {(Object.keys(SCRIPT_TYPE_LABELS) as ArchiveScriptType[]).map((k) => (
                <option key={k} value={k}>
                  {SCRIPT_TYPE_LABELS[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="block font-semibold text-fg-secondary">
            Pemilik / Kolektor (opsional)
            <input
              type="text"
              value={collectorName}
              onChange={(e) => setCollectorName(e.target.value)}
              placeholder="Misal: PP. Al-Anwar / Keluarga KH. X"
              className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
            />
          </label>
          <label className="block font-semibold text-fg-secondary">
            Perkiraan Masa / Tahun (opsional)
            <input
              type="text"
              value={estimatedPeriod}
              onChange={(e) => setEstimatedPeriod(e.target.value)}
              placeholder="Misal: Abad 19 / 1312 H"
              className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
            />
          </label>
        </div>

        <label className="block font-semibold text-fg-secondary">
          Keterangan Bersama (untuk memudahkan pencarian)
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Catat isi, kondisi kertas, watermark, kolofon, atau konteks temuan..."
            className="mt-1 w-full rounded-xl border border-line bg-surface-soft p-2.5 font-normal text-fg outline-none focus:border-brand"
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block font-semibold text-fg-secondary">
            Tag (pisahkan koma)
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="pegon, fikih, kolofon, dluwang"
              className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
            />
          </label>
          <label className="block font-semibold text-fg-secondary">
            Privasi Awal
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as ArchiveVisibility)}
              className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
            >
              <option value="private">Pribadi (Default · Hanya saya)</option>
              {canPickTeam ? (
                <option value="team">Tim Nahdlatut Turats (Lv. {settings.teamMinRoleLevel}+)</option>
              ) : null}
            </select>
          </label>
        </div>

        {progress ? (
          <div className="rounded-xl border border-gold-400/50 bg-brand-soft/60 px-3 py-2 text-[11px] font-medium text-fg">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-brand" />
                <span className="truncate">
                  Mengarsipkan ({progress.current}/{progress.total}): {progress.name}
                </span>
              </span>
              <span className="font-mono font-bold text-brand">
                {Math.round((progress.current / progress.total) * 100)}%
              </span>
            </div>
          </div>
        ) : null}

        <div className="flex justify-end gap-2 border-t border-line pt-3">
          <Button
            type="button"
            variant="outline"
            disabled={uploading}
            onClick={() => onOpenChange(false)}
          >
            Batal
          </Button>
          <Button
            type="button"
            loading={uploading}
            disabled={files.length === 0}
            onClick={() => void handleStartUpload()}
          >
            Arsipkan {files.length > 0 ? `(${files.length})` : ''}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

interface ShareModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetType: 'item' | 'folder';
  targetId: string;
  targetName: string;
  initialVisibility: ArchiveVisibility;
  initialMinRoleLevel: number | null;
  initialShares: ArchiveShareDTO[];
  teamMinRoleLevel: number;
  shareUsers: ArchiveShareOptionUser[];
  shareRoles: ArchiveShareOptionRole[];
  onSaved: () => void;
}

export function ShareArchiveModal({
  open,
  onOpenChange,
  targetType,
  targetId,
  targetName,
  initialVisibility,
  initialMinRoleLevel,
  initialShares,
  teamMinRoleLevel,
  shareUsers,
  shareRoles,
  onSaved,
}: ShareModalProps) {
  const [visibility, setVisibility] = useState<ArchiveVisibility>(initialVisibility);
  const [minRoleLevel, setMinRoleLevel] = useState<number>(initialMinRoleLevel ?? teamMinRoleLevel);
  const [grants, setGrants] = useState<
    {
      subjectType: 'user' | 'role';
      subjectId: string;
      subjectLabel: string;
      permission: ArchiveSharePermission;
    }[]
  >(
    initialShares.map((s) => ({
      subjectType: s.subjectType,
      subjectId: s.subjectId,
      subjectLabel: s.subjectLabel,
      permission: s.permission,
    })),
  );
  const [pickType, setPickType] = useState<'role' | 'user'>('role');
  const [pickId, setPickId] = useState('');
  const [pickPerm, setPickPerm] = useState<ArchiveSharePermission>('view');
  const [pending, startTransition] = useTransition();

  function addGrant(): void {
    if (!pickId) return;
    if (grants.some((g) => g.subjectType === pickType && g.subjectId === pickId)) {
      toast.info('Izin untuk subjek ini sudah ada di daftar.');
      return;
    }
    const label =
      pickType === 'role'
        ? (() => {
            const r = shareRoles.find((x) => x.id === pickId);
            return r ? `${r.name} (Lv. ${r.level})` : 'Role';
          })()
        : (() => {
            const u = shareUsers.find((x) => x.id === pickId);
            return u ? `${u.name} (${u.email})` : 'Pengguna';
          })();

    setGrants((prev) => [
      ...prev,
      { subjectType: pickType, subjectId: pickId, subjectLabel: label, permission: pickPerm },
    ]);
    setPickId('');
  }

  function handleSave(): void {
    startTransition(async () => {
      const res = await updateArchiveSharingAction({
        targetType,
        targetId,
        visibility,
        minRoleLevel: visibility === 'role_level' ? minRoleLevel : null,
        grants: grants.map((g) => ({
          subjectType: g.subjectType,
          subjectId: g.subjectId,
          permission: g.permission,
        })),
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      onOpenChange(false);
      onSaved();
    });
  }

  const TIERS: { id: ArchiveVisibility; icon: typeof Lock; title: string; desc: string }[] = [
    {
      id: 'private',
      icon: Lock,
      title: 'Pribadi (Terkunci)',
      desc: 'Hanya pemilik & Super Admin yang bisa membuka. Kontributor umum tidak bisa melihat.',
    },
    {
      id: 'team',
      icon: Shield,
      title: `Tim Nahdlatut Turats (Level ${teamMinRoleLevel}+)`,
      desc: 'Dibagikan khusus ke tim inti (Editor, Pustakawan, Admin). Kontributor umum dikecualikan.',
    },
    {
      id: 'role_level',
      icon: Users,
      title: 'Level Role Minimum Kustom',
      desc: 'Atur ambang batas level RBAC spesifik yang boleh mengakses.',
    },
    {
      id: 'shared',
      icon: Globe,
      title: 'Hanya Daftar Berbagi Khusus',
      desc: 'Hanya pengguna atau role yang tercantum di bawah yang memiliki akses.',
    },
  ];

  return (
    <Modal open={open} onOpenChange={onOpenChange} title={`Privasi & Berbagi: ${targetName}`}>
      <div className="space-y-4 text-xs">
        <div className="grid gap-2 sm:grid-cols-2">
          {TIERS.map((tier) => {
            const Icon = tier.icon;
            const active = visibility === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => setVisibility(tier.id)}
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-brand bg-brand-soft/60 ring-1 ring-brand/25'
                    : 'border-line bg-surface-soft hover:border-line-strong'
                }`}
              >
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${active ? 'text-brand' : 'text-fg-muted'}`} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center justify-between gap-1 font-semibold text-fg">
                    <span>{tier.title}</span>
                    {active ? <Check className="h-3.5 w-3.5 text-brand" /> : null}
                  </p>
                  <p className="mt-0.5 text-[10.5px] leading-snug text-fg-muted">{tier.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        {visibility === 'role_level' ? (
          <label className="block font-semibold text-fg-secondary">
            Minimal Level Role (contoh: 55 = Pustakawan ke atas, 60 = Editor ke atas)
            <select
              value={minRoleLevel}
              onChange={(e) => setMinRoleLevel(Number(e.target.value))}
              className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg"
            >
              {shareRoles.map((r) => (
                <option key={r.id} value={r.level}>
                  Level {r.level}+ ({r.name})
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <div className="space-y-2 rounded-xl border border-line bg-surface-soft p-3">
          <p className="font-semibold text-fg">Akses Khusus Tambahan (User / Role Spesifik)</p>
          <div className="grid gap-2 sm:grid-cols-[100px_1fr_130px_auto]">
            <select
              value={pickType}
              onChange={(e) => {
                setPickType(e.target.value as 'role' | 'user');
                setPickId('');
              }}
              className="h-8 rounded-lg border border-line bg-surface px-2 text-xs text-fg"
            >
              <option value="role">Role</option>
              <option value="user">Pengguna</option>
            </select>
            <select
              value={pickId}
              onChange={(e) => setPickId(e.target.value)}
              className="h-8 rounded-lg border border-line bg-surface px-2 text-xs text-fg"
            >
              <option value="">— Pilih {pickType === 'role' ? 'Role' : 'Akun'} —</option>
              {pickType === 'role'
                ? shareRoles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} (Lv. {r.level})
                    </option>
                  ))
                : shareUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.roleName})
                    </option>
                  ))}
            </select>
            <select
              value={pickPerm}
              onChange={(e) => setPickPerm(e.target.value as ArchiveSharePermission)}
              className="h-8 rounded-lg border border-line bg-surface px-2 text-xs text-fg"
            >
              <option value="view">Lihat Preview</option>
              <option value="download">Lihat + Unduh Asli</option>
              <option value="edit">Sunting Metadata</option>
            </select>
            <button
              type="button"
              onClick={addGrant}
              className="inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-lg bg-brand px-3 text-xs font-semibold text-brand-fg hover:bg-brand-hover"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah
            </button>
          </div>

          {grants.length > 0 ? (
            <ul className="mt-2 space-y-1.5">
              {grants.map((g, idx) => (
                <li
                  key={`${g.subjectType}-${g.subjectId}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface px-2.5 py-1.5"
                >
                  <span className="truncate font-medium text-fg">
                    <span className="mr-1.5 rounded bg-brand-soft px-1.5 py-0.5 text-[10px] font-bold text-brand uppercase">
                      {g.subjectType}
                    </span>
                    {g.subjectLabel}
                  </span>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-[10.5px] font-semibold text-fg-muted">
                      {g.permission === 'edit'
                        ? 'Sunting'
                        : g.permission === 'download'
                          ? 'Unduh Asli'
                          : 'Lihat'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setGrants((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-fg-muted hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[11px] text-fg-muted">Belum ada daftar berbagi khusus.</p>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-line pt-3">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button type="button" loading={pending} onClick={handleSave}>
            Simpan Izin Akses
          </Button>
        </div>
      </div>
    </Modal>
  );
}

interface ArchiveSettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: ArchiveSettingsDTO;
  shareRoles: ArchiveShareOptionRole[];
  onSaved: () => void;
}

export function ArchiveSettingsModal({
  open,
  onOpenChange,
  settings,
  shareRoles,
  onSaved,
}: ArchiveSettingsModalProps) {
  const [maxFileSizeMb, setMaxFileSizeMb] = useState(settings.maxFileSizeMb);
  const [previewWebpQuality, setPreviewWebpQuality] = useState(settings.previewWebpQuality);
  const [previewMaxPx, setPreviewMaxPx] = useState(settings.previewMaxPx);
  const [teamMinRoleLevel, setTeamMinRoleLevel] = useState(settings.teamMinRoleLevel);
  const [trashRetentionDays, setTrashRetentionDays] = useState(settings.trashRetentionDays);
  const [allowContributorUpload, setAllowContributorUpload] = useState(
    settings.allowContributorUpload,
  );
  const [pending, startTransition] = useTransition();

  function handleSave(e: React.FormEvent): void {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateArchiveSettingsAction({
        maxFileSizeMb,
        previewWebpQuality,
        previewMaxPx,
        teamMinRoleLevel,
        trashRetentionDays,
        allowContributorUpload,
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      onOpenChange(false);
      onSaved();
    });
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Pengaturan Brankas Arsip">
      <form onSubmit={handleSave} className="space-y-4 text-xs">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block font-semibold text-fg-secondary">
            Maks. Ukuran Berkas Asli (MB)
            <input
              type="number"
              min={5}
              max={200}
              value={maxFileSizeMb}
              onChange={(e) => setMaxFileSizeMb(Number(e.target.value))}
              className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg"
            />
          </label>
          <label className="block font-semibold text-fg-secondary">
            Kualitas Preview WebP (80–98)
            <input
              type="number"
              min={80}
              max={98}
              value={previewWebpQuality}
              onChange={(e) => setPreviewWebpQuality(Number(e.target.value))}
              className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg"
            />
          </label>
          <label className="block font-semibold text-fg-secondary">
            Resolusi Maks. Preview Zoom (px)
            <input
              type="number"
              min={1600}
              max={6000}
              step={200}
              value={previewMaxPx}
              onChange={(e) => setPreviewMaxPx(Number(e.target.value))}
              className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg"
            />
          </label>
          <label className="block font-semibold text-fg-secondary">
            Retensi Tong Sampah (Hari)
            <input
              type="number"
              min={7}
              max={365}
              value={trashRetentionDays}
              onChange={(e) => setTrashRetentionDays(Number(e.target.value))}
              className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg"
            />
          </label>
        </div>

        <label className="block font-semibold text-fg-secondary">
          Batas Level Minimum &quot;Tim Nahdlatut Turats&quot;
          <select
            value={teamMinRoleLevel}
            onChange={(e) => setTeamMinRoleLevel(Number(e.target.value))}
            className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg"
          >
            {shareRoles.map((r) => (
              <option key={r.id} value={r.level}>
                Level {r.level}+ ({r.name} ke atas)
              </option>
            ))}
          </select>
          <span className="mt-1 block text-[10.5px] font-normal text-fg-muted">
            Kontributor umum (Level 20) otomatis dikecualikan dari berbagi &quot;Tim NT&quot; bila
            batas disetel Level 50+.
          </span>
        </label>

        <label className="flex items-center gap-2 rounded-xl border border-line bg-surface-soft px-3 py-2.5 font-semibold text-fg-secondary">
          <input
            type="checkbox"
            checked={allowContributorUpload}
            onChange={(e) => setAllowContributorUpload(e.target.checked)}
            className="h-4 w-4 accent-brand"
          />
          Izinkan kontributor umum mengunggah temuan ke brankas pribadi mereka
        </label>

        <div className="flex justify-end gap-2 border-t border-line pt-3">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button type="submit" loading={pending}>
            <Settings className="h-3.5 w-3.5" />
            Simpan Pengaturan
          </Button>
        </div>
      </form>
    </Modal>
  );
}

interface SendToDigitizeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  itemIds: string[];
  onSent: (projectId: string) => void;
}

export function SendToDigitizeModal({
  open,
  onOpenChange,
  itemIds,
  onSent,
}: SendToDigitizeModalProps) {
  const [titleLatin, setTitleLatin] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [authorNameLatin, setAuthorNameLatin] = useState('');
  const [categoryId, setCategoryId] = useState('mcat-41');
  const [scriptType, setScriptType] = useState<'arab' | 'pegon' | 'jawi'>('arab');
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent): void {
    e.preventDefault();
    startTransition(async () => {
      const res = await sendArchiveItemsToDigitizeAction({
        itemIds,
        titleLatin,
        titleAr,
        authorNameLatin,
        categoryId,
        scriptType,
      });
      if (!res.ok || !res.projectId) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      onOpenChange(false);
      onSent(res.projectId);
    });
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`Kirim ${itemIds.length} Foto ke Studio Digitalisasi`}
    >
      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        <label className="block font-semibold text-fg-secondary">
          Judul Kitab / Naskah (Latin)
          <input
            type="text"
            required
            value={titleLatin}
            onChange={(e) => setTitleLatin(e.target.value)}
            placeholder="Misal: Risalah Fikih Pegon Rembang"
            className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg"
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block font-semibold text-fg-secondary">
            Judul Arab (opsional)
            <input
              type="text"
              dir="rtl"
              value={titleAr}
              onChange={(e) => setTitleAr(e.target.value)}
              className="font-arab mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 text-base font-normal text-fg"
            />
          </label>
          <label className="block font-semibold text-fg-secondary">
            Pengarang (opsional)
            <input
              type="text"
              value={authorNameLatin}
              onChange={(e) => setAuthorNameLatin(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg"
            />
          </label>
          <label className="block font-semibold text-fg-secondary">
            Kategori Maktabah
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg"
            >
              {MAKTABAH_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameId}
                </option>
              ))}
            </select>
          </label>
          <label className="block font-semibold text-fg-secondary">
            Aksara
            <select
              value={scriptType}
              onChange={(e) => setScriptType(e.target.value as 'arab' | 'pegon' | 'jawi')}
              className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg"
            >
              <option value="arab">Arab</option>
              <option value="pegon">Pegon</option>
              <option value="jawi">Jawi</option>
            </select>
          </label>
        </div>
        <div className="flex justify-end gap-2 border-t border-line pt-3">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button type="submit" loading={pending}>
            Buat Proyek Tahqiq
          </Button>
        </div>
      </form>
    </Modal>
  );
}
