'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Copy, FileText, Trash2, UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import { deleteMediaAssetAction } from '@/app/admin/cms/actions';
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
  const [altText, setAltText] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<MediaAssetItem | null>(null);

  async function handleFileSelect(file: File | undefined): Promise<void> {
    if (!file) return;
    setUploading(true);
    try {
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
      if (!putRes.ok) {
        throw new Error('Gagal mengunggah berkas ke Cloudflare R2.');
      }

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
        throw new Error(confirmData.error ?? 'Verifikasi magic bytes gagal.');
      }

      setAltText('');
      toast.success(`Berkas "${file.name}" lolos cek magic bytes & tersimpan.`);
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengunggah berkas.');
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
      <div className="rounded-2xl border border-dashed border-gold-400/70 bg-surface p-5 shadow-xs">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <UploadCloud className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-serif text-lg font-semibold text-fg">
                Unggah ke Cloudflare R2
              </h2>
              <p className="text-xs text-fg-muted">
                Format diizinkan: JPG, PNG, WebP (maks 8 MB) &amp; PDF (maks 35 MB). Server memeriksa{' '}
                <strong>magic bytes</strong> asli sebelum menyimpan.
              </p>
              {!r2Configured ? (
                <p className="mt-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  Mode pratinjau: variabel <code className="font-mono">R2_*</code> belum diisi di{' '}
                  <code className="font-mono">.env</code>.
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={altText}
              onChange={(e) => setAltText(e.target.value)}
              placeholder="Alt text SEO (opsional)"
              className="h-9 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg placeholder:text-fg-muted outline-none focus:border-brand sm:w-52"
            />
            <label
              className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-semibold text-brand-fg transition hover:bg-brand-hover ${
                uploading ? 'pointer-events-none opacity-60' : ''
              }`}
            >
              <UploadCloud className="h-4 w-4" />
              {uploading ? 'Mengunggah…' : 'Pilih Berkas'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="hidden"
                onChange={(e) => void handleFileSelect(e.target.files?.[0])}
              />
            </label>
          </div>
        </div>
      </div>

      <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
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
