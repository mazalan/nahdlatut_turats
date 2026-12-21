'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Copy, Crop, FileText, Loader2, Trash2, UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import { deleteMediaAssetAction } from '@/app/admin/cms/actions';
import { ImageCropUploaderModal } from '@/components/features/media/ImageCropUploaderModal';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { MediaAssetItem } from '@/lib/dal/cms';

interface MediaLibraryClientProps {
  initialAssets: MediaAssetItem[];
  r2Configured: boolean;
  source: 'database' | 'fallback';
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function MediaLibraryClient({
  initialAssets,
  r2Configured,
  source,
}: MediaLibraryClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [altText, setAltText] = useState('');
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MediaAssetItem | null>(null);

  async function uploadSingleFile(file: File): Promise<string> {
    // Images always go through unified safe WebP pipeline (works on Local Storage & Cloudflare R2!)
    if (file.type.startsWith('image/')) {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('preset', 'free');
      formData.append('originalBytes', String(file.size));
      if (altText.trim()) formData.append('altText', altText.trim().slice(0, 200));

      const res = await fetch('/api/media/upload', {
        method: 'POST',
        body: formData,
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        asset?: { fileName: string; savedPercent?: number };
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.message ?? `Gagal mengunggah "${file.name}".`);
      }
      const savedNote =
        typeof data.asset?.savedPercent === 'number' && data.asset.savedPercent > 0
          ? ` (-${data.asset.savedPercent}% WebP)`
          : ' (WebP)';
      return `${data.asset?.fileName ?? file.name}${savedNote}`;
    }

    // PDF documents use R2 presign when configured
    if (file.type === 'application/pdf') {
      if (!r2Configured) {
        throw new Error(
          'Unggah dokumen PDF langsung di Media Library membutuhkan Cloudflare R2. Untuk scan kitab PDF, gunakan Studio Digitalisasi (/admin/digitize).',
        );
      }
      const presignRes = await fetch('/api/media/presign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          altText,
        }),
      });
      const presignData = (await presignRes.json()) as {
        uploadUrl?: string;
        r2Key?: string;
        error?: string;
      };
      if (!presignRes.ok || !presignData.uploadUrl || !presignData.r2Key) {
        throw new Error(presignData.error ?? 'Gagal meminta URL unggahan presigned.');
      }

      const putRes = await fetch(presignData.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type },
        body: file,
      });
      if (!putRes.ok) throw new Error('Gagal mengunggah berkas PDF ke Cloudflare R2.');

      const confirmRes = await fetch('/api/media/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          r2Key: presignData.r2Key,
          fileName: file.name,
          declaredMimeType: file.type,
          sizeBytes: file.size,
          altText,
        }),
      });
      const confirmData = (await confirmRes.json()) as { error?: string };
      if (!confirmRes.ok) {
        throw new Error(confirmData.error ?? 'Verifikasi magic bytes PDF gagal.');
      }
      return file.name;
    }

    throw new Error(`Tipe berkas "${file.name}" tidak didukung (gunakan gambar JPG/PNG/WebP/AVIF atau PDF).`);
  }

  async function handleFilesSelect(fileList: FileList | null): Promise<void> {
    const files = Array.from(fileList ?? []);
    if (files.length === 0) return;
    setUploading(true);
    let okCount = 0;
    let lastMsg = '';
    try {
      for (const file of files) {
        try {
          lastMsg = await uploadSingleFile(file);
          okCount += 1;
        } catch (err: unknown) {
          toast.error(err instanceof Error ? err.message : `Gagal mengunggah ${file.name}.`);
        }
      }
      if (okCount > 0) {
        setAltText('');
        toast.success(
          okCount === 1
            ? `Berkas tersimpan ke Media Library: ${lastMsg}`
            : `${okCount} berkas berhasil dioptimalkan ke WebP & disimpan ke Media Library.`,
        );
        router.refresh();
      }
    } finally {
      setUploading(false);
    }
  }

  function handleCopy(url: string): void {
    void navigator.clipboard.writeText(url);
    toast.success('URL berkas disalin ke clipboard.');
  }

  function confirmDelete(): void {
    if (!deleteTarget) return;
    const target = deleteTarget;
    startTransition(async () => {
      const res = await deleteMediaAssetAction(target.id);
      if (res.ok) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.message);
      }
      setDeleteTarget(null);
    });
  }

  return (
    <div className="space-y-5">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFilesSelect(e.dataTransfer.files);
        }}
        className={`rounded-2xl border border-dashed p-5 shadow-xs transition ${
          dragging
            ? 'border-brand bg-brand-soft/60 ring-2 ring-brand/20'
            : 'border-gold-400/70 bg-surface'
        }`}
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
              {uploading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <UploadCloud className="h-5 w-5" />
              )}
            </span>
            <div>
              <h2 className="font-serif text-lg font-semibold text-fg">
                Media Library Terpusat ({r2Configured ? 'Cloudflare R2' : 'Penyimpanan Lokal Aman'})
              </h2>
              <p className="text-xs text-fg-muted">
                Tarik &amp; lepas satu atau banyak foto di sini. Semua gambar otomatis diverifikasi{' '}
                <strong>magic bytes</strong>, dikonversi ke <strong>.webp tajam</strong>, bebas metadata EXIF, dan langsung tersedia di seluruh form admin.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={altText}
              onChange={(e) => setAltText(e.target.value)}
              placeholder="Alt text SEO (opsional)"
              className="h-9 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg placeholder:text-fg-muted outline-none focus:border-brand sm:w-48"
            />
            <button
              type="button"
              onClick={() => setCropModalOpen(true)}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-line bg-surface-soft px-3 text-xs font-semibold text-fg transition hover:border-brand hover:text-brand"
            >
              <Crop className="h-3.5 w-3.5" />
              Upload + Crop
            </button>
            <label
              className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-semibold text-brand-fg transition hover:bg-brand-hover ${
                uploading ? 'pointer-events-none opacity-60' : ''
              }`}
            >
              <UploadCloud className="h-4 w-4" />
              {uploading ? 'Mengonversi…' : 'Pilih Foto'}
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/avif,image/gif,application/pdf"
                className="hidden"
                onChange={(e) => {
                  void handleFilesSelect(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {initialAssets.map((asset) => {
          const isImage = asset.mimeType.startsWith('image/');
          return (
            <div
              key={asset.id}
              className="overflow-hidden rounded-xl border border-line bg-surface shadow-xs"
            >
              <div className="flex h-32 items-center justify-center bg-surface-elevated sm:h-36">
                {isImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={asset.url}
                    alt={asset.altText || asset.fileName}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <FileText className="h-10 w-10 text-brand" />
                )}
              </div>
              <div className="space-y-2 p-3 text-xs">
                <p className="truncate font-semibold text-fg" title={asset.fileName}>
                  {asset.fileName}
                </p>
                <p className="truncate text-[11px] text-fg-muted">
                  {asset.mimeType} · {formatBytes(asset.sizeBytes)}
                </p>
                <div className="flex items-center gap-1.5 pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => handleCopy(asset.url)}
                  >
                    <Copy className="h-3 w-3" />
                    <span className="hidden sm:inline">Salin URL</span>
                  </Button>
                  {source === 'database' ? (
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 rounded-lg border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/15"
                      disabled={isPending}
                      onClick={() => setDeleteTarget(asset)}
                      aria-label={`Hapus ${asset.fileName}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <ImageCropUploaderModal
        open={cropModalOpen}
        onOpenChange={setCropModalOpen}
        title="Unggah & Pangkas Gambar ke Media Library"
        defaultPreset="free"
        onSelect={() => {
          setCropModalOpen(false);
          router.refresh();
        }}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        tone="danger"
        title={`Hapus berkas "${deleteTarget?.fileName ?? ''}"?`}
        description="Berkas akan dihapus dari daftar media library. Pastikan tidak sedang dipakai oleh artikel atau produk aktif."
        confirmLabel="Ya, Hapus Berkas"
        loading={isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
