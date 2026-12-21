'use client';

import { useRef, useState } from 'react';
import {
  Crop,
  ImagePlus,
  Library,
  Loader2,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  ImageCropUploaderModal,
  type SelectedMediaOutput,
} from './ImageCropUploaderModal';

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  preset?: 'headline' | 'editorial' | 'avatar' | 'free';
  altTextHint?: string;
  helperText?: string;
  compact?: boolean;
}

export function ImageUploadField({
  label,
  value,
  onChange,
  preset = 'editorial',
  altTextHint,
  helperText,
  compact = false,
}: ImageUploadFieldProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  async function uploadDirectFile(file: File | undefined): Promise<void> {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Hanya berkas gambar (JPG, PNG, WebP, AVIF, GIF) yang diizinkan.');
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('preset', preset);
      formData.append('originalBytes', String(file.size));
      if (altTextHint?.trim()) {
        formData.append('altText', altTextHint.trim().slice(0, 200));
      }

      const res = await fetch('/api/media/upload', {
        method: 'POST',
        body: formData,
      });
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        asset?: { url: string; savedPercent?: number; width?: number; height?: number };
      };
      if (!res.ok || !json.ok || !json.asset?.url) {
        throw new Error(json.message ?? 'Gagal mengunggah gambar.');
      }

      onChange(json.asset.url);
      const savedNote =
        typeof json.asset.savedPercent === 'number' && json.asset.savedPercent > 0
          ? ` (WebP hemat ${json.asset.savedPercent}%)`
          : ' (WebP tajam)';
      toast.success(`Gambar tersimpan ke Media Library${savedNote}.`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengunggah gambar.');
    } finally {
      setUploading(false);
    }
  }

  function handleModalSelect(media: SelectedMediaOutput): void {
    onChange(media.url);
    setModalOpen(false);
  }

  const previewClass =
    preset === 'avatar'
      ? compact
        ? 'h-16 w-16 rounded-full'
        : 'h-20 w-20 rounded-full'
      : preset === 'headline'
        ? compact
          ? 'h-20 w-36 rounded-xl'
          : 'h-28 w-48 rounded-xl'
        : compact
          ? 'h-20 w-24 rounded-xl'
          : 'h-24 w-32 rounded-xl';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-fg-secondary">{label}</label>
        <span className="text-[10.5px] font-medium text-fg-muted">
          Otomatis WebP · tersimpan di Media
        </span>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          void uploadDirectFile(f);
        }}
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files?.[0];
          void uploadDirectFile(f);
        }}
        className={`flex flex-col gap-3 rounded-2xl border p-3.5 transition sm:flex-row sm:items-center ${
          dragging
            ? 'border-brand bg-brand-soft/60 ring-2 ring-brand/20'
            : 'border-dashed border-line bg-surface-soft/75 hover:border-line-strong'
        }`}
      >
        {/* Preview Thumbnail */}
        <div
          className={`relative shrink-0 overflow-hidden border border-line bg-surface ${previewClass} flex items-center justify-center`}
        >
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={value}
              alt={altTextHint || label}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center justify-center gap-1 p-2 text-center text-fg-muted">
              <ImagePlus className="h-5 w-5 opacity-60" />
              <span className="text-[10px]">Belum ada</span>
            </div>
          )}
          {uploading ? (
            <div className="absolute inset-0 flex items-center justify-center bg-black/50 backdrop-blur-[1px]">
              <Loader2 className="h-5 w-5 animate-spin text-white" />
            </div>
          ) : null}
        </div>

        {/* Upload & Library Controls */}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-brand px-3 text-xs font-semibold text-brand-fg shadow-xs transition hover:bg-brand-hover disabled:opacity-50"
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <UploadCloud className="h-3.5 w-3.5" />
              )}
              {uploading ? 'Mengonversi WebP…' : value ? 'Unggah Baru' : 'Unggah Foto'}
            </button>

            <button
              type="button"
              disabled={uploading}
              onClick={() => setModalOpen(true)}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-fg transition hover:border-brand hover:text-brand disabled:opacity-50"
            >
              {value ? <Crop className="h-3.5 w-3.5" /> : <Library className="h-3.5 w-3.5" />}
              {value ? 'Crop / Media' : 'Pilih dari Media'}
            </button>

            {value ? (
              <button
                type="button"
                disabled={uploading}
                onClick={() => onChange('')}
                title="Hapus foto ini"
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-rose-200/80 bg-surface px-2.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Hapus
              </button>
            ) : null}
          </div>

          <p className="text-[11px] leading-snug text-fg-muted">
            {helperText ??
              'Tarik & lepas gambar di sini atau klik Unggah Foto. Otomatis dikonversi ke .webp tajam dan masuk ke Media Library.'}
          </p>
        </div>
      </div>

      <ImageCropUploaderModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={label}
        defaultPreset={preset}
        onSelect={handleModalSelect}
      />
    </div>
  );
}
