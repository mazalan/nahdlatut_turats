'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Copy, FileText, Trash2, UploadCloud } from 'lucide-react';
import { deleteMediaAssetAction } from '@/app/admin/cms/actions';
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
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function handleFileSelect(file: File | undefined): Promise<void> {
    if (!file) return;
    setUploading(true);
    setStatusMsg(null);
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
      setStatusMsg({ ok: true, text: `Berkas "${file.name}" lolos cek magic bytes & tersimpan.` });
      router.refresh();
    } catch (err: unknown) {
      setStatusMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Gagal mengunggah berkas.',
      });
    } finally {
      setUploading(false);
    }
  }

  function handleCopy(url: string): void {
    void navigator.clipboard.writeText(url);
    setStatusMsg({ ok: true, text: `URL disalin: ${url}` });
  }

  function handleDelete(id: string): void {
    startTransition(async () => {
      const res = await deleteMediaAssetAction(id);
      setStatusMsg({ ok: res.ok, text: res.message });
      if (res.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      {/* Upload Card */}
      <div className="rounded-2xl border border-dashed border-gold-400 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-soft text-emerald-900">
              <UploadCloud className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-serif text-lg font-semibold text-emerald-950">
                Unggah ke Cloudflare R2
              </h2>
              <p className="text-xs text-ink-500">
                Format diizinkan: JPG, PNG, WebP (maks 8 MB) &amp; PDF (maks 35 MB). Server memeriksa{' '}
                <strong>magic bytes</strong> asli sebelum menyimpan.
              </p>
              {!r2Configured ? (
                <p className="mt-1 text-[11px] font-semibold text-amber-800">
                  Mode pratinjau: variabel <code>R2_*</code> belum diisi di <code>.env</code>.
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
              className="h-9 w-52 rounded-lg border border-parchment-300 px-3 text-xs outline-none focus:border-emerald-700"
            />
            <label
              className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-900 px-4 text-xs font-semibold text-parchment-50 hover:bg-emerald-800 ${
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

      {statusMsg ? (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
            statusMsg.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-red-300 bg-red-50 text-red-800'
          }`}
        >
          {statusMsg.text}
        </div>
      ) : null}

      {/* Assets Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {initialAssets.map((asset) => {
          const isImage = asset.mimeType.startsWith('image/');
          return (
            <div
              key={asset.id}
              className="overflow-hidden rounded-xl border border-parchment-300 bg-white shadow-xs"
            >
              <div className="flex h-36 items-center justify-center bg-parchment-100">
                {isImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={asset.url}
                    alt={asset.altText || asset.fileName}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <FileText className="h-10 w-10 text-emerald-900" />
                )}
              </div>
              <div className="space-y-2 p-3 text-xs">
                <p className="truncate font-semibold text-emerald-950" title={asset.fileName}>
                  {asset.fileName}
                </p>
                <p className="text-[11px] text-ink-500">
                  {asset.mimeType} · {formatBytes(asset.sizeBytes)}
                </p>
                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => handleCopy(asset.url)}
                    className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-md border border-parchment-300 bg-parchment-50 text-[11px] font-semibold text-ink-800 hover:bg-parchment-100"
                  >
                    <Copy className="h-3 w-3" />
                    Salin URL
                  </button>
                  {source === 'database' ? (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDelete(asset.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-red-200 text-red-700 hover:bg-red-50"
                      aria-label={`Hapus ${asset.fileName}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
