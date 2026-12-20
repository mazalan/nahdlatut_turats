'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import Cropper, { type Area, type Point } from 'react-easy-crop';
import imageCompression from 'browser-image-compression';
import {
  Check,
  Crop,
  ImagePlus,
  Library,
  Loader2,
  RotateCw,
  Search,
  Sparkles,
  UploadCloud,
  X,
  ZoomIn,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';

export interface SelectedMediaOutput {
  url: string;
  altText: string;
  caption?: string;
  width?: number | null;
  height?: number | null;
  blurDataUrl?: string | null;
}

interface MediaListItem {
  id: string;
  url: string;
  fileName: string;
  altText: string;
  sizeBytes: number;
  originalBytes?: number | null;
  width?: number | null;
  height?: number | null;
  storageDriver?: string;
}

interface ImageCropUploaderModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  defaultPreset?: 'headline' | 'editorial' | 'avatar' | 'free';
  showCaptionField?: boolean;
  onSelect: (media: SelectedMediaOutput) => void;
}

const ASPECT_OPTIONS: {
  id: 'headline' | 'editorial' | 'avatar' | 'free';
  label: string;
  aspect: number | undefined;
}[] = [
  { id: 'headline', label: '16:9 Headline', aspect: 16 / 9 },
  { id: 'editorial', label: '4:3 Editorial', aspect: 4 / 3 },
  { id: 'avatar', label: '1:1 Persegi', aspect: 1 },
  { id: 'free', label: '3:2 Bebas', aspect: 3 / 2 },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function createCroppedBlob(
  imageSrc: string,
  pixelCrop: Area,
  rotationDeg: number,
): Promise<Blob> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new window.Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Gagal memuat pratinjau gambar untuk crop.'));
    el.src = imageSrc;
  });

  const rad = (rotationDeg * Math.PI) / 180;
  const sin = Math.abs(Math.sin(rad));
  const cos = Math.abs(Math.cos(rad));
  const bBoxWidth = Math.round(img.width * cos + img.height * sin);
  const bBoxHeight = Math.round(img.width * sin + img.height * cos);

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = bBoxWidth;
  tempCanvas.height = bBoxHeight;
  const tCtx = tempCanvas.getContext('2d');
  if (!tCtx) throw new Error('Kanvas browser tidak tersedia.');

  tCtx.translate(bBoxWidth / 2, bBoxHeight / 2);
  tCtx.rotate(rad);
  tCtx.translate(-img.width / 2, -img.height / 2);
  tCtx.drawImage(img, 0, 0);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = Math.max(1, Math.round(pixelCrop.width));
  outCanvas.height = Math.max(1, Math.round(pixelCrop.height));
  const oCtx = outCanvas.getContext('2d');
  if (!oCtx) throw new Error('Kanvas output tidak tersedia.');

  oCtx.drawImage(
    tempCanvas,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    outCanvas.width,
    outCanvas.height,
  );

  return new Promise<Blob>((resolve, reject) => {
    outCanvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Gagal mengekspor hasil crop gambar.'));
      },
      'image/webp',
      0.92,
    );
  });
}

export function ImageCropUploaderModal({
  open,
  onOpenChange,
  title = 'Pustaka & Pengunggah Gambar Cerdas',
  defaultPreset = 'headline',
  showCaptionField = false,
  onSelect,
}: ImageCropUploaderModalProps) {
  const [tab, setTab] = useState<'upload' | 'library'>('upload');
  const [preset, setPreset] = useState<'headline' | 'editorial' | 'avatar' | 'free'>(defaultPreset);

  // Upload & Crop state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [rawFile, setRawFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [altText, setAltText] = useState('');
  const [caption, setCaption] = useState('');
  const [uploading, setUploading] = useState(false);
  const [statusLabel, setStatusLabel] = useState<string | null>(null);

  // Library state
  const [libraryItems, setLibraryItems] = useState<MediaListItem[]>([]);
  const [libraryQuery, setLibraryQuery] = useState('');
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const [selectedLibrary, setSelectedLibrary] = useState<MediaListItem | null>(null);

  const loadLibrary = useCallback(async (q: string) => {
    setLoadingLibrary(true);
    try {
      const res = await fetch(`/api/media/list?q=${encodeURIComponent(q)}`);
      if (res.ok) {
        const data = (await res.json()) as { ok: boolean; items: MediaListItem[] };
        if (data.ok) setLibraryItems(data.items);
      }
    } finally {
      setLoadingLibrary(false);
    }
  }, []);

  useEffect(() => {
    if (!open || tab !== 'library') return;
    const timer = setTimeout(() => {
      void loadLibrary(libraryQuery);
    }, 200);
    return () => clearTimeout(timer);
  }, [open, tab, libraryQuery, loadLibrary]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleChooseFile(file: File | undefined): void {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Hanya berkas gambar (JPEG, PNG, WebP, AVIF) yang diizinkan.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      toast.error('Ukuran berkas maksimal 15 MB.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setRawFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setRotation(0);
    setAltText((prev) => prev || file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' '));
  }

  async function handleProcessAndUpload(): Promise<void> {
    if (!rawFile || !previewUrl) {
      toast.error('Pilih gambar terlebih dahulu.');
      return;
    }

    setUploading(true);
    try {
      let uploadBlob: Blob = rawFile;

      if (croppedAreaPixels) {
        setStatusLabel('Memotong area gambar...');
        uploadBlob = await createCroppedBlob(previewUrl, croppedAreaPixels, rotation);
      }

      setStatusLabel('Mengompresi cerdas di browser (Web Worker)...');
      const fileForCompression = new File(
        [uploadBlob],
        rawFile.name.replace(/\.[^/.]+$/, '.webp'),
        { type: uploadBlob.type || 'image/webp' },
      );

      let compressedFile: File = fileForCompression;
      try {
        compressedFile = await imageCompression(fileForCompression, {
          maxSizeMB: 1.8,
          maxWidthOrHeight: preset === 'avatar' ? 640 : 1920,
          useWebWorker: true,
          fileType: 'image/webp',
          initialQuality: 0.88,
        });
      } catch {
        // Fallback smoothly to cropped blob if Web Worker compression fails
      }

      setStatusLabel('Optimasi Sharp WebP + strip EXIF di server...');
      const fd = new FormData();
      fd.append('file', compressedFile, compressedFile.name);
      fd.append('preset', preset);
      fd.append('altText', altText.trim());
      fd.append('originalBytes', String(rawFile.size));

      const res = await fetch('/api/media/upload', {
        method: 'POST',
        body: fd,
      });

      const payload = (await res.json()) as {
        ok: boolean;
        message?: string;
        asset?: {
          url: string;
          altText: string;
          width: number;
          height: number;
          originalBytes: number;
          sizeBytes: number;
          savedPercent: number;
          blurDataUrl: string;
          storageDriver: string;
        };
      };

      if (!res.ok || !payload.ok || !payload.asset) {
        toast.error(payload.message ?? 'Gagal mengunggah gambar.');
        return;
      }

      const a = payload.asset;
      toast.success(
        `Gambar dioptimasi (WebP ${a.width}×${a.height}): ${formatBytes(a.originalBytes)} → ${formatBytes(a.sizeBytes)}${a.savedPercent > 0 ? ` (hemat ${a.savedPercent}%)` : ''}`,
      );

      onSelect({
        url: a.url,
        altText: altText.trim() || a.altText,
        caption: caption.trim() || undefined,
        width: a.width,
        height: a.height,
        blurDataUrl: a.blurDataUrl,
      });

      // Reset local upload state
      setRawFile(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      setCaption('');
      onOpenChange(false);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Gagal memproses gambar.');
    } finally {
      setUploading(false);
      setStatusLabel(null);
    }
  }

  function handleConfirmLibrary(): void {
    if (!selectedLibrary) return;
    onSelect({
      url: selectedLibrary.url,
      altText: altText.trim() || selectedLibrary.altText || selectedLibrary.fileName,
      caption: caption.trim() || undefined,
      width: selectedLibrary.width,
      height: selectedLibrary.height,
    });
    setSelectedLibrary(null);
    setCaption('');
    onOpenChange(false);
  }

  const currentAspect = ASPECT_OPTIONS.find((a) => a.id === preset)?.aspect ?? 16 / 9;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 flex max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <ImagePlus className="h-4.5 w-4.5" />
              </div>
              <div>
                <Dialog.Title className="font-serif text-lg font-semibold text-fg">
                  {title}
                </Dialog.Title>
                <p className="text-[11px] text-fg-muted">
                  Crop interaktif · Kompresi otomatis WebP tajam · Strip EXIF aman
                </p>
              </div>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface-soft text-fg-secondary hover:text-fg"
                aria-label="Tutup modal media"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          {/* Mode Tabs */}
          <div className="flex gap-2 border-b border-line bg-surface-soft/70 px-5 py-2.5">
            <button
              type="button"
              onClick={() => setTab('upload')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === 'upload'
                  ? 'bg-brand text-brand-fg shadow-xs'
                  : 'text-fg-secondary hover:bg-surface-elevated hover:text-fg'
              }`}
            >
              <Crop className="h-3.5 w-3.5" />
              Upload &amp; Crop Baru
            </button>
            <button
              type="button"
              onClick={() => setTab('library')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === 'library'
                  ? 'bg-brand text-brand-fg shadow-xs'
                  : 'text-fg-secondary hover:bg-surface-elevated hover:text-fg'
              }`}
            >
              <Library className="h-3.5 w-3.5" />
              Pilih dari Pustaka Media
            </button>
          </div>

          {/* Body */}
          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            {tab === 'upload' ? (
              <div className="space-y-4">
                {!previewUrl ? (
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleChooseFile(e.dataTransfer.files[0]);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line-strong bg-surface-soft/70 px-6 py-14 text-center transition hover:border-brand hover:bg-brand-soft/30"
                  >
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand">
                      <UploadCloud className="h-7 w-7" />
                    </div>
                    <p className="mt-4 font-serif text-lg font-semibold text-fg">
                      Tarik &amp; lepaskan gambar di sini, atau klik untuk memilih
                    </p>
                    <p className="mt-1 text-xs text-fg-muted">
                      Mendukung JPG, PNG, WebP, AVIF hingga 15 MB · Otomatis dikonversi ke WebP
                      ringan tanpa mengorbankan ketajaman
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                      className="hidden"
                      onChange={(e) => handleChooseFile(e.target.files?.[0])}
                    />
                  </div>
                ) : (
                  <>
                    {/* Aspect Ratio Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        {ASPECT_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setPreset(opt.id)}
                            className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                              preset === opt.id
                                ? 'bg-brand text-brand-fg'
                                : 'border border-line bg-surface-soft text-fg-secondary hover:text-fg'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setRawFile(null);
                          if (previewUrl) URL.revokeObjectURL(previewUrl);
                          setPreviewUrl(null);
                        }}
                        className="cursor-pointer text-xs font-semibold text-fg-muted hover:text-danger"
                      >
                        Ganti gambar
                      </button>
                    </div>

                    {/* Interactive Crop Canvas */}
                    <div className="relative h-[280px] w-full overflow-hidden rounded-xl border border-line bg-black/90 sm:h-[320px]">
                      <Cropper
                        image={previewUrl}
                        crop={crop}
                        zoom={zoom}
                        rotation={rotation}
                        aspect={currentAspect}
                        onCropChange={setCrop}
                        onZoomChange={setZoom}
                        onCropComplete={(_, pixels) => setCroppedAreaPixels(pixels)}
                      />
                    </div>

                    {/* Zoom & Rotate Controls */}
                    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-surface-soft px-4 py-2.5">
                      <label className="flex flex-1 items-center gap-2 text-xs text-fg-secondary">
                        <ZoomIn className="h-4 w-4 text-fg-muted" />
                        <span className="shrink-0">Zoom</span>
                        <input
                          type="range"
                          min={1}
                          max={3}
                          step={0.05}
                          value={zoom}
                          onChange={(e) => setZoom(Number(e.target.value))}
                          className="w-full accent-brand"
                        />
                        <span className="w-10 text-right font-mono text-[11px] tabular-nums">
                          {Math.round(zoom * 100)}%
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setRotation((r) => (r + 90) % 360)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-fg hover:bg-surface-elevated"
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                        Putar 90°
                      </button>
                      {rawFile ? (
                        <span className="rounded-full bg-gold-soft px-2.5 py-0.5 text-[11px] font-semibold text-[#8a5a10]">
                          Asli: {formatBytes(rawFile.size)}
                        </span>
                      ) : null}
                    </div>
                  </>
                )}

                {/* Alt & Caption */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-fg-secondary">
                      Teks Alt (SEO &amp; Aksesibilitas)
                    </label>
                    <input
                      type="text"
                      value={altText}
                      onChange={(e) => setAltText(e.target.value)}
                      placeholder="Deskripsi ringkas isi gambar..."
                      className="h-9 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand"
                    />
                  </div>
                  {showCaptionField ? (
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-fg-secondary">
                        Keterangan / Sumber Gambar (Opsional)
                      </label>
                      <input
                        type="text"
                        value={caption}
                        onChange={(e) => setCaption(e.target.value)}
                        placeholder="Dok. Lajnah Turats Nusantara"
                        className="h-9 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand"
                      />
                    </div>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-fg-muted" />
                  <input
                    type="search"
                    value={libraryQuery}
                    onChange={(e) => setLibraryQuery(e.target.value)}
                    placeholder="Cari berdasarkan nama berkas atau teks alt..."
                    className="h-10 w-full rounded-xl border border-line bg-surface-soft pr-3 pl-9 text-xs text-fg outline-none focus:border-brand"
                  />
                </div>

                {loadingLibrary ? (
                  <div className="flex items-center justify-center py-12 text-xs text-fg-muted">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Memuat pustaka media...
                  </div>
                ) : libraryItems.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-line py-10 text-center text-xs text-fg-muted">
                    Belum ada gambar yang cocok. Unggah gambar baru di tab sebelah kiri.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                    {libraryItems.map((item) => {
                      const active = selectedLibrary?.id === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setSelectedLibrary(item);
                            setAltText(item.altText || item.fileName);
                          }}
                          className={`group relative overflow-hidden rounded-xl border text-left transition ${
                            active
                              ? 'border-brand ring-2 ring-brand/30'
                              : 'border-line hover:border-gold-400'
                          }`}
                        >
                          <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-soft">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.url}
                              alt={item.altText || item.fileName}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                            {active ? (
                              <span className="absolute top-2 right-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand text-brand-fg shadow-sm">
                                <Check className="h-3.5 w-3.5" />
                              </span>
                            ) : null}
                          </div>
                          <div className="p-2">
                            <p className="truncate text-[11px] font-semibold text-fg">
                              {item.fileName}
                            </p>
                            <p className="text-[10px] text-fg-muted">
                              {formatBytes(item.sizeBytes)}
                              {item.width && item.height ? ` · ${item.width}×${item.height}` : ''}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectedLibrary ? (
                  <div className="grid gap-3 rounded-xl border border-line bg-surface-soft p-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-fg-secondary">
                        Alt Text
                      </label>
                      <input
                        type="text"
                        value={altText}
                        onChange={(e) => setAltText(e.target.value)}
                        className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-xs text-fg outline-none focus:border-brand"
                      />
                    </div>
                    {showCaptionField ? (
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-fg-secondary">
                          Caption (Opsional)
                        </label>
                        <input
                          type="text"
                          value={caption}
                          onChange={(e) => setCaption(e.target.value)}
                          className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-xs text-fg outline-none focus:border-brand"
                        />
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-soft/70 px-5 py-3.5">
            <div className="flex items-center gap-2 text-[11px] text-fg-muted">
              <Sparkles className="h-3.5 w-3.5 text-accent-gold" />
              <span>{statusLabel ?? 'Otomatis WebP q84 · hemat 70–85% ukuran file'}</span>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
                Batal
              </Button>
              {tab === 'upload' ? (
                <Button
                  variant="primary"
                  size="sm"
                  disabled={!rawFile || uploading}
                  loading={uploading}
                  onClick={() => void handleProcessAndUpload()}
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  Kompresi &amp; Gunakan
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  disabled={!selectedLibrary}
                  onClick={handleConfirmLibrary}
                >
                  <Check className="h-3.5 w-3.5" />
                  Pilih Gambar Ini
                </Button>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
