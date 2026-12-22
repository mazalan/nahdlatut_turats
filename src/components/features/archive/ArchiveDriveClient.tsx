'use client';

import { useCallback, useEffect, useState, useTransition } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import {
  Archive,
  ChevronRight,
  Download,
  FileText,
  Folder,
  FolderPlus,
  HardDrive,
  LayoutGrid,
  List,
  Lock,
  RotateCcw,
  Save,
  ScanText,
  Search,
  Settings,
  Share2,
  Shield,
  Trash2,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  moveArchiveItemsAction,
  permanentDeleteArchiveItemAction,
  restoreArchiveFolderAction,
  restoreArchiveItemAction,
  softDeleteArchiveFolderAction,
  softDeleteArchiveItemAction,
  updateArchiveItemMetadataAction,
} from '@/app/admin/arsip/actions';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { ArchiveFolderDTO, ArchiveItemDTO, ArchiveWorkspacePayload } from '@/lib/dal/archive';
import type { ArchiveCurationStatus, ArchiveObjectType, ArchiveScriptType } from '@/db/schema';
import { formatArchiveBytes } from '@/lib/archive/utils';
import {
  ArchiveSettingsModal,
  BatchUploadModal,
  CreateFolderModal,
  OBJECT_TYPE_LABELS,
  SCRIPT_TYPE_LABELS,
  SendToDigitizeModal,
  ShareArchiveModal,
  VISIBILITY_META,
} from './ArchiveModals';

const ManuscriptDeepViewer = dynamic(
  () =>
    import('@/components/features/digitize/ManuscriptDeepViewer').then(
      (m) => m.ManuscriptDeepViewer,
    ),
  { ssr: false },
);

interface ArchiveDriveClientProps {
  initialData: ArchiveWorkspacePayload;
  userRoleLevel: number;
  isSuperAdmin: boolean;
}

const SCOPES: {
  id: ArchiveWorkspacePayload['scope'];
  label: string;
  icon: typeof Archive;
}[] = [
  { id: 'all', label: 'Semua Akses', icon: HardDrive },
  { id: 'mine', label: 'Pribadi Saya', icon: Lock },
  { id: 'team', label: 'Tim NT', icon: Shield },
  { id: 'shared', label: 'Dibagikan', icon: Users },
  { id: 'trash', label: 'Sampah', icon: Trash2 },
];

export function ArchiveDriveClient({
  initialData,
  userRoleLevel,
  isSuperAdmin,
}: ArchiveDriveClientProps) {
  const router = useRouter();
  const [data, setData] = useState<ArchiveWorkspacePayload>(initialData);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [objectType, setObjectType] = useState('ALL');
  const [scriptType, setScriptType] = useState('ALL');
  const [kindFilter, setKindFilter] = useState('ALL');

  // Selection state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Active modals & inspector
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [digitizeModalOpen, setDigitizeModalOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState<
    | { type: 'item'; item: ArchiveItemDTO }
    | { type: 'folder'; folder: ArchiveFolderDTO }
    | null
  >(null);
  const [inspectorItem, setInspectorItem] = useState<ArchiveItemDTO | null>(null);
  const [inspectMaster, setInspectMaster] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: 'item_soft' | 'item_perm'; item: ArchiveItemDTO }
    | { kind: 'folder_soft'; folder: ArchiveFolderDTO }
    | null
  >(null);

  // Inspector metadata edit form state
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDesc, setMetaDesc] = useState('');
  const [metaObjectType, setMetaObjectType] = useState<ArchiveObjectType>('manuscript');
  const [metaScriptType, setMetaScriptType] = useState<ArchiveScriptType>('arab');
  const [metaStatus, setMetaStatus] = useState<ArchiveCurationStatus>('draft');
  const [metaCollector, setMetaCollector] = useState('');
  const [metaPeriod, setMetaPeriod] = useState('');
  const [metaTags, setMetaTags] = useState('');
  const [pending, startTransition] = useTransition();

  const canManageSettings = isSuperAdmin || userRoleLevel >= 80;
  const canPickTeam = isSuperAdmin || userRoleLevel >= data.settings.teamMinRoleLevel;

  const fetchWorkspace = useCallback(
    async (overrides?: {
      scope?: ArchiveWorkspacePayload['scope'];
      folderId?: string | null;
      q?: string;
      objectType?: string;
      scriptType?: string;
      kind?: string;
    }) => {
      setLoading(true);
      try {
        const nextScope = overrides?.scope ?? data.scope;
        const nextFolder =
          overrides?.folderId !== undefined ? overrides.folderId : data.currentFolderId;
        const nextQ = overrides?.q !== undefined ? overrides.q : searchQuery;
        const nextObj = overrides?.objectType ?? objectType;
        const nextScr = overrides?.scriptType ?? scriptType;
        const nextKind = overrides?.kind ?? kindFilter;

        const qs = new URLSearchParams({ scope: nextScope });
        if (nextFolder) qs.set('folderId', nextFolder);
        if (nextQ.trim()) qs.set('q', nextQ.trim());
        if (nextObj !== 'ALL') qs.set('objectType', nextObj);
        if (nextScr !== 'ALL') qs.set('scriptType', nextScr);
        if (nextKind !== 'ALL') qs.set('kind', nextKind);

        const res = await fetch(`/api/arsip/list?${qs.toString()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const json = (await res.json()) as ArchiveWorkspacePayload;
        setData(json);
        setSelectedIds([]);
      } finally {
        setLoading(false);
      }
    },
    [data.currentFolderId, data.scope, kindFilter, objectType, searchQuery, scriptType],
  );

  // Debounced search
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchWorkspace({ q: searchQuery });
    }, 280);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery]);

  function openInspector(item: ArchiveItemDTO): void {
    setInspectorItem(item);
    setInspectMaster(false);
    setMetaTitle(item.title);
    setMetaDesc(item.description);
    setMetaObjectType(item.objectType);
    setMetaScriptType(item.scriptType);
    setMetaStatus(item.curationStatus);
    setMetaCollector(item.collectorName ?? '');
    setMetaPeriod(item.estimatedPeriod ?? '');
    setMetaTags(item.tags.join(', '));
  }

  function handleSaveMetadata(): void {
    if (!inspectorItem) return;
    startTransition(async () => {
      const tags = metaTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await updateArchiveItemMetadataAction({
        id: inspectorItem.id,
        title: metaTitle,
        description: metaDesc,
        objectType: metaObjectType,
        scriptType: metaScriptType,
        curationStatus: metaStatus,
        collectorName: metaCollector || null,
        estimatedPeriod: metaPeriod || null,
        tags,
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      await fetchWorkspace();
      setInspectorItem(null);
    });
  }

  function toggleSelect(id: string): void {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function handleConfirmDelete(): void {
    if (!deleteTarget) return;
    const t = deleteTarget;
    startTransition(async () => {
      const res =
        t.kind === 'folder_soft'
          ? await softDeleteArchiveFolderAction(t.folder.id)
          : t.kind === 'item_perm'
            ? await permanentDeleteArchiveItemAction(t.item.id)
            : await softDeleteArchiveItemAction(t.item.id);

      setDeleteTarget(null);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      if (t.kind !== 'folder_soft' && inspectorItem?.id === t.item.id) {
        setInspectorItem(null);
      }
      await fetchWorkspace();
    });
  }

  const savedPercent =
    data.stats.totalMasterBytes > 0 && data.stats.totalPreviewBytes > 0
      ? Math.max(
          0,
          Math.round(
            ((data.stats.totalMasterBytes - data.stats.totalPreviewBytes) /
              data.stats.totalMasterBytes) *
              100,
          ),
        )
      : 0;

  return (
    <div className="space-y-5">
      {!data.isDatabaseReady ? (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
          <strong>Database arsip belum dimigrasi:</strong> Jalankan{' '}
          <code className="rounded bg-black/10 px-1.5 py-0.5 font-mono">bun run db:migrate</code>{' '}
          untuk mengaktifkan tabel Brankas Arsip &amp; Temuan (migrasi <code>0015</code>).
        </div>
      ) : null}

      {/* Header & Summary Strip */}
      <div className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-[11px] font-bold tracking-wider text-accent-gold uppercase">
            Arsip Internal · Default Pribadi
          </p>
          <h1 className="font-serif text-2xl font-semibold text-fg sm:text-3xl">
            Brankas Arsip &amp; Galeri Temuan
          </h1>
          <p className="mt-1 text-xs text-fg-muted">
            Penyimpanan 3-tier anti-pecah: <strong>Master Asli utuh</strong> (SHA-256) +{' '}
            <strong>Preview WebP Q{data.settings.previewWebpQuality} (4:4:4)</strong> untuk zoom
            tajam + Thumbnail ringan. Maks {data.settings.maxFileSizeMb} MB/berkas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManageSettings ? (
            <Button variant="outline" size="sm" onClick={() => setSettingsModalOpen(true)}>
              <Settings className="h-3.5 w-3.5" />
              Pengaturan
            </Button>
          ) : null}
          <Button variant="outline" size="sm" onClick={() => setFolderModalOpen(true)}>
            <FolderPlus className="h-3.5 w-3.5" />
            Folder Baru
          </Button>
          <Button size="sm" onClick={() => setUploadModalOpen(true)}>
            <UploadCloud className="h-3.5 w-3.5" />
            Unggah Temuan
          </Button>
        </div>
      </div>

      {/* Main Layout: Left Scope Rail + Right Drive Area */}
      <div className="grid gap-5 lg:grid-cols-[225px_minmax(0,1fr)]">
        {/* Left Navigation & Storage Stats */}
        <aside className="space-y-4">
          <nav className="flex gap-1.5 overflow-x-auto rounded-2xl border border-line bg-surface p-2 lg:flex-col">
            {SCOPES.map((s) => {
              const Icon = s.icon;
              const active = data.scope === s.id;
              const badge =
                s.id === 'mine'
                  ? data.stats.myPrivateCount
                  : s.id === 'team'
                    ? data.stats.teamSharedCount
                    : s.id === 'trash'
                      ? data.stats.trashCount
                      : s.id === 'all'
                        ? data.stats.accessibleCount
                        : null;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => void fetchWorkspace({ scope: s.id, folderId: null })}
                  className={`flex shrink-0 cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-brand text-brand-fg shadow-xs'
                      : 'text-fg-secondary hover:bg-surface-soft hover:text-fg'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5" />
                    {s.label}
                  </span>
                  {badge !== null ? (
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                        active ? 'bg-white/20 text-white' : 'bg-surface-elevated text-fg-muted'
                      }`}
                    >
                      {badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="hidden rounded-2xl border border-line bg-surface p-4 text-xs lg:block">
            <p className="font-bold text-fg">Ringkasan Ruang Arsip</p>
            <div className="mt-2.5 space-y-1.5 text-[11px] text-fg-secondary">
              <div className="flex justify-between">
                <span>Master Asli (100%):</span>
                <strong className="font-mono text-fg">
                  {formatArchiveBytes(data.stats.totalMasterBytes)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Preview WebP Tajam:</span>
                <strong className="font-mono text-brand">
                  {formatArchiveBytes(data.stats.totalPreviewBytes)}
                </strong>
              </div>
              {savedPercent > 0 ? (
                <p className="pt-1 text-[10.5px] text-emerald-700 dark:text-emerald-300">
                  Hemat bandwidth pratinjau ~{savedPercent}% tanpa mengorbankan file master.
                </p>
              ) : null}
            </div>
          </div>
        </aside>

        {/* Right Drive Workspace */}
        <section className="min-w-0 space-y-4">
          {/* Toolbar: Search + Filters + View Mode */}
          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-fg-muted" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari judul, keterangan, tag, pemilik, Arab/Pegon..."
                  className="h-9 w-full rounded-xl border border-line bg-surface-soft pr-3 pl-9 text-xs text-fg outline-none focus:border-brand"
                />
              </div>

              <select
                value={objectType}
                onChange={(e) => {
                  setObjectType(e.target.value);
                  void fetchWorkspace({ objectType: e.target.value });
                }}
                className="h-9 rounded-xl border border-line bg-surface-soft px-2.5 text-xs text-fg"
              >
                <option value="ALL">Semua Jenis</option>
                {(Object.keys(OBJECT_TYPE_LABELS) as ArchiveObjectType[]).map((k) => (
                  <option key={k} value={k}>
                    {OBJECT_TYPE_LABELS[k]}
                  </option>
                ))}
              </select>

              <select
                value={scriptType}
                onChange={(e) => {
                  setScriptType(e.target.value);
                  void fetchWorkspace({ scriptType: e.target.value });
                }}
                className="h-9 rounded-xl border border-line bg-surface-soft px-2.5 text-xs text-fg"
              >
                <option value="ALL">Semua Aksara</option>
                {(Object.keys(SCRIPT_TYPE_LABELS) as ArchiveScriptType[]).map((k) => (
                  <option key={k} value={k}>
                    {SCRIPT_TYPE_LABELS[k]}
                  </option>
                ))}
              </select>

              <select
                value={kindFilter}
                onChange={(e) => {
                  setKindFilter(e.target.value);
                  void fetchWorkspace({ kind: e.target.value });
                }}
                className="h-9 rounded-xl border border-line bg-surface-soft px-2.5 text-xs text-fg"
              >
                <option value="ALL">Foto &amp; PDF</option>
                <option value="image">Hanya Foto</option>
                <option value="pdf">Hanya PDF</option>
              </select>

              <div className="flex items-center rounded-xl border border-line bg-surface-soft p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="Tampilan Grid"
                  className={`cursor-pointer rounded-lg p-1.5 ${
                    viewMode === 'grid' ? 'bg-brand text-brand-fg' : 'text-fg-muted'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-label="Tampilan Daftar"
                  className={`cursor-pointer rounded-lg p-1.5 ${
                    viewMode === 'list' ? 'bg-brand text-brand-fg' : 'text-fg-muted'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Breadcrumbs */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-1 text-fg-muted">
                <button
                  type="button"
                  onClick={() => void fetchWorkspace({ folderId: null })}
                  className="cursor-pointer font-semibold text-fg hover:text-brand"
                >
                  {SCOPES.find((s) => s.id === data.scope)?.label ?? 'Brankas'}
                </button>
                {data.breadcrumbs.map((b) => (
                  <span key={b.id} className="inline-flex items-center gap-1">
                    <ChevronRight className="h-3.5 w-3.5" />
                    <button
                      type="button"
                      onClick={() => void fetchWorkspace({ folderId: b.id })}
                      className="cursor-pointer font-medium text-fg hover:text-brand"
                    >
                      {b.name}
                    </button>
                  </span>
                ))}
              </div>
              {loading ? (
                <span className="text-[11px] font-medium text-brand">Memuat…</span>
              ) : (
                <span className="text-[11px] text-fg-muted">
                  {data.folders.length} folder · {data.items.length} berkas
                </span>
              )}
            </div>

            {/* Batch Action Strip */}
            {selectedIds.length > 0 && data.scope !== 'trash' ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold-400/60 bg-accent-gold-soft px-3 py-2 text-xs">
                <span className="font-bold text-fg">{selectedIds.length} berkas dipilih</span>
                <div className="flex flex-wrap items-center gap-2">
                  {data.folders.length > 0 ? (
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const target = e.target.value;
                        if (!target) return;
                        startTransition(async () => {
                          const res = await moveArchiveItemsAction({
                            itemIds: selectedIds,
                            targetFolderId: target === '__ROOT__' ? null : target,
                          });
                          if (res.ok) {
                            toast.success(res.message);
                            await fetchWorkspace();
                          } else toast.error(res.message);
                        });
                      }}
                      className="h-7 rounded-lg border border-line bg-surface px-2 text-[11px]"
                    >
                      <option value="">Pindahkan ke…</option>
                      <option value="__ROOT__">Folder Utama</option>
                      {data.folders.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setDigitizeModalOpen(true)}
                    className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg bg-brand px-2.5 text-[11px] font-semibold text-brand-fg hover:bg-brand-hover"
                  >
                    <ScanText className="h-3 w-3" />
                    Kirim ke Studio Digitalisasi
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="inline-flex h-7 cursor-pointer items-center rounded-lg border border-line bg-surface px-2 text-[11px] font-semibold text-fg"
                  >
                    Batal
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          {/* Folders Grid */}
          {data.folders.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {data.folders.map((folder) => {
                const vis = VISIBILITY_META[folder.visibility];
                return (
                  <div
                    key={folder.id}
                    className="group flex flex-col justify-between rounded-2xl border border-line bg-surface p-3.5 shadow-xs transition hover:border-brand/60"
                  >
                    <button
                      type="button"
                      disabled={data.scope === 'trash'}
                      onClick={() => void fetchWorkspace({ folderId: folder.id })}
                      className="flex cursor-pointer items-start gap-2.5 text-left"
                    >
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                        <Folder className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-fg">{folder.name}</p>
                        <p className="mt-0.5 truncate text-[10.5px] text-fg-muted">
                          {folder.ownerName}
                        </p>
                      </div>
                    </button>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${vis.className}`}>
                        {vis.short}
                      </span>
                      <div className="flex items-center gap-1">
                        {data.scope === 'trash' ? (
                          <button
                            type="button"
                            onClick={() =>
                              startTransition(async () => {
                                const res = await restoreArchiveFolderAction(folder.id);
                                if (res.ok) {
                                  toast.success(res.message);
                                  await fetchWorkspace();
                                } else toast.error(res.message);
                              })
                            }
                            className="inline-flex h-6 cursor-pointer items-center gap-1 rounded bg-brand-soft px-2 text-[10px] font-bold text-brand"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Pulihkan
                          </button>
                        ) : (
                          <>
                            {folder.canShare ? (
                              <button
                                type="button"
                                onClick={() => setShareTarget({ type: 'folder', folder })}
                                title="Bagikan / atur privasi folder"
                                className="cursor-pointer rounded p-1 text-fg-muted hover:bg-surface-soft hover:text-brand"
                              >
                                <Share2 className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                            {folder.canDelete ? (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget({ kind: 'folder_soft', folder })}
                                title="Pindahkan folder ke sampah"
                                className="cursor-pointer rounded p-1 text-fg-muted hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}

          {/* Empty State */}
          {data.folders.length === 0 && data.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-surface p-12 text-center">
              <Archive className="h-10 w-10 text-fg-muted/40" />
              <p className="font-serif text-lg font-semibold text-fg">
                {data.scope === 'trash'
                  ? 'Tong sampah kosong'
                  : searchQuery
                    ? 'Tidak ada temuan yang cocok'
                    : 'Folder ini masih kosong'}
              </p>
              <p className="max-w-sm text-xs text-fg-muted">
                {data.scope === 'trash'
                  ? 'Berkas yang dihapus sementara akan disimpan aman di sini.'
                  : 'Unggah foto manuskrip, dokumen penting, atau PDF lapangan. Secara default berkas Anda tersimpan pribadi.'}
              </p>
              {data.scope !== 'trash' ? (
                <Button size="sm" className="mt-2" onClick={() => setUploadModalOpen(true)}>
                  <UploadCloud className="h-3.5 w-3.5" />
                  Unggah Temuan Pertama
                </Button>
              ) : null}
            </div>
          ) : null}

          {/* Items View: Grid or List */}
          {data.items.length > 0 && viewMode === 'grid' ? (
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-4">
              {data.items.map((item) => {
                const vis = VISIBILITY_META[item.visibility];
                const checked = selectedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className={`group overflow-hidden rounded-2xl border bg-surface shadow-xs transition ${
                      checked
                        ? 'border-brand ring-2 ring-brand/25'
                        : 'border-line hover:border-brand/50'
                    }`}
                  >
                    <div className="relative h-40 cursor-pointer overflow-hidden bg-surface-elevated">
                      <button
                        type="button"
                        onClick={() => openInspector(item)}
                        className="h-full w-full cursor-pointer"
                      >
                        {item.kind === 'image' ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.thumbUrl}
                            alt={item.title}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full flex-col items-center justify-center gap-1.5 text-rose-600 dark:text-rose-400">
                            <FileText className="h-11 w-11" />
                            <span className="rounded bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] font-bold">
                              PDF ARSIP
                            </span>
                          </div>
                        )}
                      </button>

                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSelect(item.id)}
                        aria-label={`Pilih ${item.title}`}
                        className="absolute top-2.5 left-2.5 h-4 w-4 cursor-pointer rounded accent-brand shadow-xs"
                      />
                      <span
                        className={`pointer-events-none absolute top-2.5 right-2.5 rounded-full px-2 py-0.5 text-[9.5px] font-bold shadow-xs ${vis.className}`}
                      >
                        {vis.short}
                      </span>
                    </div>

                    <div className="space-y-1.5 p-3 text-xs">
                      <button
                        type="button"
                        onClick={() => openInspector(item)}
                        className="block w-full cursor-pointer truncate text-left font-bold text-fg hover:text-brand"
                      >
                        {item.title}
                      </button>
                      <p className="truncate text-[10.5px] text-fg-muted">
                        {OBJECT_TYPE_LABELS[item.objectType]} ·{' '}
                        {SCRIPT_TYPE_LABELS[item.scriptType]}
                      </p>
                      <div className="flex items-center justify-between pt-1 text-[10.5px] text-fg-muted">
                        <span className="font-mono">{formatArchiveBytes(item.masterSizeBytes)}</span>
                        <div className="flex items-center gap-1">
                          {data.scope === 'trash' ? (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  startTransition(async () => {
                                    const res = await restoreArchiveItemAction(item.id);
                                    if (res.ok) {
                                      toast.success(res.message);
                                      await fetchWorkspace();
                                    } else toast.error(res.message);
                                  })
                                }
                                title="Pulihkan"
                                className="cursor-pointer rounded p-1 text-brand hover:bg-brand-soft"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                              {canManageSettings ? (
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget({ kind: 'item_perm', item })}
                                  title="Hapus permanen"
                                  className="cursor-pointer rounded p-1 text-rose-600 hover:bg-rose-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              ) : null}
                            </>
                          ) : (
                            <>
                              {item.canShare ? (
                                <button
                                  type="button"
                                  onClick={() => setShareTarget({ type: 'item', item })}
                                  title="Bagikan / Privasi"
                                  className="cursor-pointer rounded p-1 hover:bg-surface-soft hover:text-brand"
                                >
                                  <Share2 className="h-3.5 w-3.5" />
                                </button>
                              ) : null}
                              {item.canDelete ? (
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget({ kind: 'item_soft', item })}
                                  title="Pindahkan ke Sampah"
                                  className="cursor-pointer rounded p-1 hover:bg-rose-50 hover:text-rose-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              ) : null}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : data.items.length > 0 ? (
            <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-line bg-surface-soft text-[11px] font-bold text-fg-muted uppercase">
                  <tr>
                    <th className="w-10 p-3" />
                    <th className="p-3">Temuan</th>
                    <th className="p-3">Jenis / Aksara</th>
                    <th className="p-3">Privasi</th>
                    <th className="p-3">Master</th>
                    <th className="p-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.items.map((item) => {
                    const vis = VISIBILITY_META[item.visibility];
                    return (
                      <tr key={item.id} className="hover:bg-surface-soft/70">
                        <td className="p-3">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(item.id)}
                            onChange={() => toggleSelect(item.id)}
                            className="h-4 w-4 accent-brand"
                          />
                        </td>
                        <td className="p-3">
                          <button
                            type="button"
                            onClick={() => openInspector(item)}
                            className="flex cursor-pointer items-center gap-2.5 text-left"
                          >
                            {item.kind === 'image' ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.thumbUrl}
                                alt={item.title}
                                className="h-10 w-10 rounded-lg border border-line object-cover"
                              />
                            ) : (
                              <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600">
                                <FileText className="h-5 w-5" />
                              </span>
                            )}
                            <div>
                              <p className="font-semibold text-fg hover:text-brand">{item.title}</p>
                              <p className="text-[10.5px] text-fg-muted">{item.ownerName}</p>
                            </div>
                          </button>
                        </td>
                        <td className="p-3 text-fg-secondary">
                          {OBJECT_TYPE_LABELS[item.objectType]} · {SCRIPT_TYPE_LABELS[item.scriptType]}
                        </td>
                        <td className="p-3">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${vis.className}`}>
                            {vis.short}
                          </span>
                        </td>
                        <td className="p-3 font-mono text-[11px] text-fg-muted">
                          {formatArchiveBytes(item.masterSizeBytes)}
                        </td>
                        <td className="p-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {item.canShare && data.scope !== 'trash' ? (
                              <button
                                type="button"
                                onClick={() => setShareTarget({ type: 'item', item })}
                                className="cursor-pointer rounded p-1.5 hover:bg-surface-elevated hover:text-brand"
                              >
                                <Share2 className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                            {item.canDownloadMaster ? (
                              <a
                                href={`${item.masterUrl}&download=1`}
                                className="rounded p-1.5 hover:bg-surface-elevated hover:text-brand"
                                title="Unduh Master Asli"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </a>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>
      </div>

      {/* FULL-SCREEN DEEP-ZOOM INSPECTOR & METADATA EDITOR */}
      {inspectorItem ? (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/75 p-2 backdrop-blur-xs sm:p-4">
          <div className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl lg:flex-row">
            {/* Left: OpenSeadragon Deep-Zoom Stage or PDF Preview */}
            <div className="relative flex min-h-[45vh] flex-1 flex-col bg-[#141716]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2 text-xs text-white">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate font-semibold">{inspectorItem.title}</span>
                  {inspectorItem.width && inspectorItem.height ? (
                    <span className="hidden rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] sm:inline">
                      {inspectorItem.width}×{inspectorItem.height}px
                    </span>
                  ) : null}
                </div>
                <div className="flex items-center gap-1.5">
                  {inspectorItem.kind === 'image' && inspectorItem.hasPreview ? (
                    <div className="flex items-center rounded-lg bg-white/10 p-0.5 text-[10.5px]">
                      <button
                        type="button"
                        onClick={() => setInspectMaster(false)}
                        className={`cursor-pointer rounded-md px-2 py-1 font-semibold ${
                          !inspectMaster ? 'bg-gold-500 text-emerald-950' : 'text-white/75'
                        }`}
                      >
                        Preview WebP ({formatArchiveBytes(inspectorItem.previewSizeBytes ?? 0)})
                      </button>
                      {inspectorItem.canDownloadMaster ? (
                        <button
                          type="button"
                          onClick={() => setInspectMaster(true)}
                          className={`cursor-pointer rounded-md px-2 py-1 font-semibold ${
                            inspectMaster ? 'bg-gold-500 text-emerald-950' : 'text-white/75'
                          }`}
                        >
                          Master Asli ({formatArchiveBytes(inspectorItem.masterSizeBytes)})
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                  {inspectorItem.canDownloadMaster ? (
                    <a
                      href={`${inspectorItem.masterUrl}&download=1`}
                      className="inline-flex h-7 items-center gap-1 rounded-lg bg-brand px-2.5 text-[11px] font-semibold text-white hover:bg-brand-hover"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Unduh Asli
                    </a>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setInspectorItem(null)}
                    aria-label="Tutup pratinjau"
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="min-h-0 flex-1">
                {inspectorItem.kind === 'image' ? (
                  <ManuscriptDeepViewer
                    imageUrl={inspectMaster ? inspectorItem.masterUrl : inspectorItem.viewUrl}
                    pageNumber={null}
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center text-white">
                    <FileText className="h-14 w-14 text-rose-400" />
                    <p className="text-sm font-semibold">{inspectorItem.originalFileName}</p>
                    <p className="text-xs text-white/70">
                      Berkas PDF Arsip Internal ·{' '}
                      {formatArchiveBytes(inspectorItem.masterSizeBytes)}
                    </p>
                    {inspectorItem.canDownloadMaster ? (
                      <a
                        href={`${inspectorItem.masterUrl}&download=1`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gold-500 px-5 text-xs font-bold text-emerald-950"
                      >
                        <Download className="h-4 w-4" />
                        Unduh Dokumen PDF Asli
                      </a>
                    ) : null}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Rich Metadata & Actions Sidebar */}
            <aside className="flex w-full shrink-0 flex-col border-t border-line bg-surface lg:w-[360px] lg:border-t-0 lg:border-l">
              <div className="flex items-center justify-between border-b border-line px-4 py-3 text-xs">
                <span className="font-bold tracking-wide text-fg uppercase">
                  Keterangan &amp; Metadata
                </span>
                {inspectorItem.canShare ? (
                  <button
                    type="button"
                    onClick={() => setShareTarget({ type: 'item', item: inspectorItem })}
                    className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface-soft px-2.5 text-[11px] font-semibold text-brand hover:border-brand"
                  >
                    <Share2 className="h-3 w-3" />
                    Privasi / Share
                  </button>
                ) : null}
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
                <div className="rounded-xl border border-line bg-surface-soft p-3 text-[11px]">
                  <p>
                    <strong>Pengunggah:</strong> {inspectorItem.ownerName}
                  </p>
                  <p className="mt-1 truncate font-mono text-[10px] text-fg-muted">
                    SHA-256: {inspectorItem.masterSha256.slice(0, 24)}…
                  </p>
                  <p className="mt-1">
                    <strong>Status Akses:</strong> {VISIBILITY_META[inspectorItem.visibility].label}
                  </p>
                </div>

                <label className="block font-semibold text-fg-secondary">
                  Judul Temuan
                  <input
                    type="text"
                    disabled={!inspectorItem.canEdit}
                    value={metaTitle}
                    onChange={(e) => setMetaTitle(e.target.value)}
                    className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg disabled:opacity-60"
                  />
                </label>

                <label className="block font-semibold text-fg-secondary">
                  Deskripsi / Catatan Pencarian
                  <textarea
                    rows={4}
                    disabled={!inspectorItem.canEdit}
                    value={metaDesc}
                    onChange={(e) => setMetaDesc(e.target.value)}
                    placeholder="Tulis keterangan lengkap isi foto, kondisi, watermark, kolofon..."
                    className="mt-1 w-full rounded-xl border border-line bg-surface-soft p-2.5 font-normal text-fg disabled:opacity-60"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block font-semibold text-fg-secondary">
                    Jenis
                    <select
                      disabled={!inspectorItem.canEdit}
                      value={metaObjectType}
                      onChange={(e) => setMetaObjectType(e.target.value as ArchiveObjectType)}
                      className="mt-1 h-8 w-full rounded-lg border border-line bg-surface-soft px-2 font-normal text-fg"
                    >
                      {(Object.keys(OBJECT_TYPE_LABELS) as ArchiveObjectType[]).map((k) => (
                        <option key={k} value={k}>
                          {OBJECT_TYPE_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block font-semibold text-fg-secondary">
                    Aksara
                    <select
                      disabled={!inspectorItem.canEdit}
                      value={metaScriptType}
                      onChange={(e) => setMetaScriptType(e.target.value as ArchiveScriptType)}
                      className="mt-1 h-8 w-full rounded-lg border border-line bg-surface-soft px-2 font-normal text-fg"
                    >
                      {(Object.keys(SCRIPT_TYPE_LABELS) as ArchiveScriptType[]).map((k) => (
                        <option key={k} value={k}>
                          {SCRIPT_TYPE_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block font-semibold text-fg-secondary">
                  Pemilik / Kolektor
                  <input
                    type="text"
                    disabled={!inspectorItem.canEdit}
                    value={metaCollector}
                    onChange={(e) => setMetaCollector(e.target.value)}
                    className="mt-1 h-8 w-full rounded-lg border border-line bg-surface-soft px-3 font-normal text-fg"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block font-semibold text-fg-secondary">
                    Masa / Tahun
                    <input
                      type="text"
                      disabled={!inspectorItem.canEdit}
                      value={metaPeriod}
                      onChange={(e) => setMetaPeriod(e.target.value)}
                      className="mt-1 h-8 w-full rounded-lg border border-line bg-surface-soft px-2 font-normal text-fg"
                    />
                  </label>
                  <label className="block font-semibold text-fg-secondary">
                    Status Kurasi
                    <select
                      disabled={!inspectorItem.canEdit}
                      value={metaStatus}
                      onChange={(e) => setMetaStatus(e.target.value as ArchiveCurationStatus)}
                      className="mt-1 h-8 w-full rounded-lg border border-line bg-surface-soft px-2 font-normal text-fg"
                    >
                      <option value="draft">Draf Temuan</option>
                      <option value="submitted">Diajukan</option>
                      {canPickTeam ? <option value="verified">Terverifikasi</option> : null}
                      {canPickTeam ? <option value="archived">Diarsipkan</option> : null}
                    </select>
                  </label>
                </div>

                <label className="block font-semibold text-fg-secondary">
                  Tag (pisahkan koma)
                  <input
                    type="text"
                    disabled={!inspectorItem.canEdit}
                    value={metaTags}
                    onChange={(e) => setMetaTags(e.target.value)}
                    className="mt-1 h-8 w-full rounded-lg border border-line bg-surface-soft px-3 font-normal text-fg"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-soft p-3">
                {inspectorItem.kind === 'image' && canPickTeam ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedIds([inspectorItem.id]);
                      setInspectorItem(null);
                      setDigitizeModalOpen(true);
                    }}
                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-gold-400/70 bg-accent-gold-soft px-2.5 text-[11px] font-bold text-fg"
                  >
                    <ScanText className="h-3.5 w-3.5 text-accent-gold" />
                    Digitalisasi
                  </button>
                ) : (
                  <span />
                )}
                {inspectorItem.canEdit ? (
                  <Button size="sm" loading={pending} onClick={handleSaveMetadata}>
                    <Save className="h-3.5 w-3.5" />
                    Simpan
                  </Button>
                ) : null}
              </div>
            </aside>
          </div>
        </div>
      ) : null}

      {/* MODALS */}
      <CreateFolderModal
        open={folderModalOpen}
        onOpenChange={setFolderModalOpen}
        parentId={data.currentFolderId}
        canPickTeam={canPickTeam}
        teamMinRoleLevel={data.settings.teamMinRoleLevel}
        onCreated={() => void fetchWorkspace()}
      />

      <BatchUploadModal
        open={uploadModalOpen}
        onOpenChange={setUploadModalOpen}
        folderId={data.currentFolderId}
        settings={data.settings}
        canPickTeam={canPickTeam}
        onUploaded={() => void fetchWorkspace()}
      />

      {shareTarget ? (
        <ShareArchiveModal
          open
          onOpenChange={(open) => {
            if (!open) setShareTarget(null);
          }}
          targetType={shareTarget.type}
          targetId={shareTarget.type === 'item' ? shareTarget.item.id : shareTarget.folder.id}
          targetName={shareTarget.type === 'item' ? shareTarget.item.title : shareTarget.folder.name}
          initialVisibility={
            shareTarget.type === 'item' ? shareTarget.item.visibility : shareTarget.folder.visibility
          }
          initialMinRoleLevel={
            shareTarget.type === 'item'
              ? shareTarget.item.minRoleLevel
              : shareTarget.folder.minRoleLevel
          }
          initialShares={
            shareTarget.type === 'item' ? shareTarget.item.shares : shareTarget.folder.shares
          }
          teamMinRoleLevel={data.settings.teamMinRoleLevel}
          shareUsers={data.shareUsers}
          shareRoles={data.shareRoles}
          onSaved={() => void fetchWorkspace()}
        />
      ) : null}

      <ArchiveSettingsModal
        open={settingsModalOpen}
        onOpenChange={setSettingsModalOpen}
        settings={data.settings}
        shareRoles={data.shareRoles}
        onSaved={() => void fetchWorkspace()}
      />

      <SendToDigitizeModal
        open={digitizeModalOpen}
        onOpenChange={setDigitizeModalOpen}
        itemIds={selectedIds}
        onSent={(projectId) => router.push(`/admin/digitize/${projectId}`)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        tone="danger"
        title={
          deleteTarget?.kind === 'item_perm'
            ? 'Hapus Permanen Berkas Master?'
            : 'Pindahkan ke Tong Sampah?'
        }
        description={
          deleteTarget?.kind === 'item_perm'
            ? `Berkas "${deleteTarget.item.title}" beserta file MASTER ASLI akan dihapus permanen dan tidak bisa dikembalikan.`
            : 'Item akan dipindahkan ke Tong Sampah dan masih dapat dipulihkan.'
        }
        confirmLabel={deleteTarget?.kind === 'item_perm' ? 'Hapus Permanen' : 'Ya, Pindahkan'}
        loading={pending}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
