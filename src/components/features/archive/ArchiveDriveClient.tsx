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
  Info,
  LayoutGrid,
  List,
  Lock,
  Plus,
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
import type { ArchiveWorkspacePayload, ArchiveFolderDTO, ArchiveItemDTO } from '@/lib/dal/archive';
import { formatArchiveBytes } from '@/lib/archive/utils';
import {
  ArchiveSettingsModal,
  BatchUploadModal,
  CreateFolderModal,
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
  const [viewMode, setViewMode] = useState<'compact' | 'grid' | 'list'>('compact');

  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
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
  const [mobileInfoOpen, setMobileInfoOpen] = useState(false);
  const [fabMenuOpen, setFabMenuOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: 'item_soft' | 'item_perm'; item: ArchiveItemDTO }
    | { kind: 'folder_soft'; folder: ArchiveFolderDTO }
    | null
  >(null);

  // Inspector metadata edit form state (ringkas: Judul + Keterangan)
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDesc, setMetaDesc] = useState('');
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
        const nextKind = overrides?.kind ?? kindFilter;

        const qs = new URLSearchParams({ scope: nextScope });
        if (nextFolder) qs.set('folderId', nextFolder);
        if (nextQ.trim()) qs.set('q', nextQ.trim());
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
    [data.currentFolderId, data.scope, kindFilter, searchQuery],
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
    setMobileInfoOpen(false);
    setMetaTitle(item.title);
    setMetaDesc(item.description);
  }

  function handleSaveMetadata(): void {
    if (!inspectorItem) return;
    startTransition(async () => {
      const res = await updateArchiveItemMetadataAction({
        id: inspectorItem.id,
        title: metaTitle,
        description: metaDesc,
        objectType: inspectorItem.objectType,
        scriptType: inspectorItem.scriptType,
        curationStatus: inspectorItem.curationStatus,
        collectorName: inspectorItem.collectorName,
        estimatedPeriod: inspectorItem.estimatedPeriod,
        foundDate: inspectorItem.foundDate,
        provinceId: inspectorItem.provinceId,
        regencyId: inspectorItem.regencyId,
        tags: inspectorItem.tags,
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

      {/* Compact Mobile App Title Row (<sm) */}
      <div className="flex items-center justify-between gap-2 sm:hidden">
        <div>
          <p className="text-[10px] font-bold tracking-wider text-accent-gold uppercase">
            Arsip Internal · Maks {data.settings.maxFileSizeMb} MB
          </p>
          <p className="text-[11px] text-fg-muted">
            Master utuh + Preview WebP Q{data.settings.previewWebpQuality}
          </p>
        </div>
        {canManageSettings ? (
          <button
            type="button"
            onClick={() => setSettingsModalOpen(true)}
            aria-label="Pengaturan arsip"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface text-fg active:scale-95"
          >
            <Settings className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {/* Desktop Header & Summary Strip (sm+) */}
      <div className="hidden flex-col gap-4 rounded-2xl border border-line bg-surface p-5 shadow-xs sm:flex lg:flex-row lg:items-center lg:justify-between">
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
      <div className="grid grid-cols-1 gap-3 sm:gap-5 lg:grid-cols-[225px_minmax(0,1fr)]">
        {/* Left Navigation & Storage Stats */}
        <aside className="min-w-0 space-y-4">
          <nav className="no-scrollbar flex max-w-full gap-1.5 overflow-x-auto pb-0.5 lg:flex-col lg:rounded-2xl lg:border lg:border-line lg:bg-surface lg:p-2">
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
          <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-surface p-3 sm:p-3.5">
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-fg-muted" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari judul, keterangan, atau nama berkas..."
                  className="h-9 w-full rounded-xl border border-line bg-surface-soft pr-3 pl-9 text-xs text-fg outline-none focus:border-brand"
                />
              </div>

              <div className="flex items-center justify-between gap-2 sm:shrink-0 sm:justify-end">
                <select
                  value={kindFilter}
                  onChange={(e) => {
                    setKindFilter(e.target.value);
                    void fetchWorkspace({ kind: e.target.value });
                  }}
                  className="h-9 min-w-0 flex-1 rounded-xl border border-line bg-surface-soft px-2.5 text-xs text-fg sm:flex-initial"
                >
                  <option value="ALL">Foto &amp; PDF</option>
                  <option value="image">Hanya Foto</option>
                  <option value="pdf">Hanya PDF</option>
                </select>

                <div className="flex shrink-0 items-center rounded-xl border border-line bg-surface-soft p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('compact')}
                    title="Grid Rapat (ala Google Drive)"
                    aria-label="Grid Rapat"
                    className={`cursor-pointer rounded-lg px-2 py-1 text-[10px] font-bold ${
                      viewMode === 'compact' ? 'bg-brand text-brand-fg' : 'text-fg-muted'
                    }`}
                  >
                    3×
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    title="Grid Sedang"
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
                    title="Daftar"
                    aria-label="Tampilan Daftar"
                    className={`cursor-pointer rounded-lg p-1.5 ${
                      viewMode === 'list' ? 'bg-brand text-brand-fg' : 'text-fg-muted'
                    }`}
                  >
                    <List className="h-3.5 w-3.5" />
                  </button>
                </div>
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

          {/* Items View: Compact 3-Col (Google Drive Mobile), Medium Grid, or List */}
          {data.items.length > 0 && viewMode === 'compact' ? (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 lg:grid-cols-5 xl:grid-cols-6">
              {data.items.map((item) => {
                const vis = VISIBILITY_META[item.visibility];
                const checked = selectedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className={`group overflow-hidden rounded-xl border bg-surface transition active:scale-[0.98] ${
                      checked
                        ? 'border-brand ring-2 ring-brand/25'
                        : 'border-line hover:border-brand/50'
                    }`}
                  >
                    <div className="relative aspect-square overflow-hidden bg-surface-elevated">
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
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full flex-col items-center justify-center gap-1 text-rose-600 dark:text-rose-400">
                            <FileText className="h-7 w-7 sm:h-9 sm:w-9" />
                            <span className="font-mono text-[9px] font-bold">PDF</span>
                          </div>
                        )}
                      </button>

                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSelect(item.id)}
                        aria-label={`Pilih ${item.title}`}
                        className="absolute top-1.5 left-1.5 h-3.5 w-3.5 cursor-pointer rounded accent-brand shadow-xs"
                      />
                      <span
                        className={`pointer-events-none absolute right-1 bottom-1 rounded-full px-1.5 py-0.5 text-[8px] font-bold shadow-xs sm:text-[9px] ${vis.className}`}
                      >
                        {vis.short}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openInspector(item)}
                      className="block w-full cursor-pointer truncate px-1.5 py-1.5 text-left text-[10.5px] font-semibold text-fg hover:text-brand sm:px-2 sm:text-[11px]"
                    >
                      {item.title}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : data.items.length > 0 && viewMode === 'grid' ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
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
                      <p className="line-clamp-2 min-h-[2.2em] text-[10.5px] text-fg-muted">
                        {item.description || item.originalFileName}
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
                    <th className="p-3">Keterangan</th>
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
                        <td className="max-w-[260px] truncate p-3 text-fg-secondary">
                          {item.description || '-'}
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
        <div className="fixed inset-0 z-50 flex flex-col bg-black sm:bg-black/75 sm:p-4 sm:backdrop-blur-xs">
          <div className="relative flex h-full w-full flex-col overflow-hidden bg-surface shadow-2xl sm:rounded-2xl sm:border sm:border-line lg:flex-row">
            {/* Left: OpenSeadragon Deep-Zoom Stage or PDF Preview (100% full-screen on mobile!) */}
            <div className="relative flex min-h-0 flex-1 flex-col bg-[#141716]">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 pt-[max(10px,env(safe-area-inset-top))] pb-2.5 text-xs text-white sm:py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate font-semibold">{inspectorItem.title}</span>
                  {inspectorItem.width && inspectorItem.height ? (
                    <span className="hidden rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] sm:inline">
                      {inspectorItem.width}×{inspectorItem.height}px
                    </span>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {inspectorItem.kind === 'image' && inspectorItem.hasPreview ? (
                    <div className="hidden items-center rounded-lg bg-white/10 p-0.5 text-[10.5px] sm:flex">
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
                  <button
                    type="button"
                    onClick={() => setMobileInfoOpen((v) => !v)}
                    className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-3 text-[11px] font-semibold transition active:scale-95 lg:hidden ${
                      mobileInfoOpen ? 'bg-gold-500 text-emerald-950' : 'bg-white/15 text-white'
                    }`}
                  >
                    <Info className="h-3.5 w-3.5" />
                    Info
                  </button>
                  {inspectorItem.canDownloadMaster ? (
                    <a
                      href={`${inspectorItem.masterUrl}&download=1`}
                      className="hidden h-7 items-center gap-1 rounded-lg bg-brand px-2.5 text-[11px] font-semibold text-white hover:bg-brand-hover sm:inline-flex"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Unduh Asli
                    </a>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      setInspectorItem(null);
                      setMobileInfoOpen(false);
                    }}
                    aria-label="Tutup pratinjau"
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/15 hover:bg-white/25 sm:h-7 sm:w-7 sm:rounded-lg"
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

            {/* Right / Mobile Bottom Sheet: Rich Metadata & Actions */}
            <aside
              className={`${
                mobileInfoOpen
                  ? 'mobile-sheet-enter fixed inset-x-0 bottom-0 z-[60] flex max-h-[82dvh] rounded-t-3xl border-t shadow-2xl'
                  : 'hidden'
              } w-full shrink-0 flex-col border-line bg-surface lg:static lg:flex lg:max-h-none lg:w-[360px] lg:rounded-none lg:border-t-0 lg:border-l`}
            >
              <div className="mx-auto mt-2.5 h-1.5 w-11 rounded-full bg-line lg:hidden" />
              <div className="flex items-center justify-between border-b border-line px-4 py-3 text-xs">
                <span className="font-bold tracking-wide text-fg uppercase">
                  Keterangan &amp; Info
                </span>
                <div className="flex items-center gap-1.5">
                  {inspectorItem.canShare ? (
                    <button
                      type="button"
                      onClick={() => setShareTarget({ type: 'item', item: inspectorItem })}
                      className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface-soft px-2.5 text-[11px] font-semibold text-brand hover:border-brand"
                    >
                      <Share2 className="h-3 w-3" />
                      Share
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setMobileInfoOpen(false)}
                    aria-label="Tutup panel info"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line text-fg-muted lg:hidden"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 text-xs">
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
                  {inspectorItem.canDownloadMaster ? (
                    <div className="mt-2.5 flex flex-wrap gap-2 border-t border-line pt-2.5 lg:hidden">
                      {inspectorItem.kind === 'image' && inspectorItem.hasPreview ? (
                        <button
                          type="button"
                          onClick={() => setInspectMaster((v) => !v)}
                          className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-fg"
                        >
                          {inspectMaster ? 'Lihat Preview WebP' : 'Lihat Master Asli'}
                        </button>
                      ) : null}
                      <a
                        href={`${inspectorItem.masterUrl}&download=1`}
                        className="inline-flex items-center gap-1 rounded-lg bg-brand px-2.5 py-1.5 text-[11px] font-semibold text-brand-fg"
                      >
                        <Download className="h-3 w-3" />
                        Unduh Asli ({formatArchiveBytes(inspectorItem.masterSizeBytes)})
                      </a>
                    </div>
                  ) : null}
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
                  Keterangan
                  <textarea
                    rows={8}
                    disabled={!inspectorItem.canEdit}
                    value={metaDesc}
                    onChange={(e) => setMetaDesc(e.target.value)}
                    placeholder="Tulis keterangan foto/dokumen agar mudah dicari kembali..."
                    className="mt-1 w-full rounded-xl border border-line bg-surface-soft p-3 font-normal text-fg disabled:opacity-60"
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

      {/* Google Drive-style Mobile Floating Action Button (+) */}
      {data.scope !== 'trash' ? (
        <div className="fixed right-4 bottom-[calc(74px+env(safe-area-inset-bottom))] z-30 flex flex-col items-end gap-2 sm:hidden">
          {fabMenuOpen ? (
            <div className="mobile-sheet-enter flex flex-col gap-1.5 rounded-2xl border border-line bg-surface p-2 text-xs shadow-2xl">
              <button
                type="button"
                onClick={() => {
                  setFabMenuOpen(false);
                  setUploadModalOpen(true);
                }}
                className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 font-semibold text-fg active:bg-surface-soft"
              >
                <UploadCloud className="h-4 w-4 text-brand" />
                Unggah Foto / PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  setFabMenuOpen(false);
                  setFolderModalOpen(true);
                }}
                className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 font-semibold text-fg active:bg-surface-soft"
              >
                <FolderPlus className="h-4 w-4 text-accent-gold" />
                Folder Baru
              </button>
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => setFabMenuOpen((v) => !v)}
            aria-label="Tambah temuan atau folder"
            className="inline-flex h-13 w-13 cursor-pointer items-center justify-center rounded-2xl bg-brand text-brand-fg shadow-xl transition active:scale-90"
          >
            <Plus className={`h-6 w-6 transition-transform duration-200 ${fabMenuOpen ? 'rotate-45' : ''}`} />
          </button>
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
