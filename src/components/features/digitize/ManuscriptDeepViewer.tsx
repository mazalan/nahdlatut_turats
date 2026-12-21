'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Crop,
  FlipHorizontal,
  ImageOff,
  RotateCcw,
  RotateCw,
  Ruler,
  SlidersHorizontal,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type OpenSeadragon from 'openseadragon';

type PaperPreset = 'original' | 'faded' | 'binarize' | 'invert' | 'dluwang';

const PRESET_FILTERS: Readonly<Record<PaperPreset, { label: string; css: string }>> = {
  original: { label: 'Asli', css: '' },
  faded: { label: 'Tinta Pudar', css: 'contrast(155%) brightness(106%) saturate(60%)' },
  binarize: { label: 'Hitam-Putih', css: 'grayscale(100%) contrast(210%) brightness(112%)' },
  invert: { label: 'Inversi', css: 'invert(100%) contrast(130%)' },
  dluwang: { label: 'Dluwang', css: 'sepia(20%) contrast(145%) brightness(108%) saturate(55%)' },
};

interface ManuscriptDeepViewerProps {
  imageUrl: string | null;
  pageNumber: number | null;
  cropBusy?: boolean;
  ocrScanning?: boolean;
  ocrElapsedSec?: number;
  onCropOcr?: (croppedDataUrl: string) => void;
}

export function ManuscriptDeepViewer({
  imageUrl,
  pageNumber,
  cropBusy = false,
  ocrScanning = false,
  ocrElapsedSec = 0,
  onCropOcr,
}: ManuscriptDeepViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<OpenSeadragon.Viewer | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [preset, setPreset] = useState<PaperPreset>('original');
  const [contrast, setContrast] = useState(105);
  const [brightness, setBrightness] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  // Reading line ruler
  const [rulerOn, setRulerOn] = useState(false);
  const [rulerY, setRulerY] = useState(42); // percentage

  // Crop OCR selection mode
  const [cropMode, setCropMode] = useState(false);
  const [cropBox, setCropBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);

  // Initialize OpenSeadragon dynamically on client only (window-safe!)
  useEffect(() => {
    if (!imageUrl || !containerRef.current) return;
    let active = true;
    let instance: OpenSeadragon.Viewer | null = null;

    void import('openseadragon').then((mod) => {
      if (!active || !containerRef.current) return;
      const OSD = mod.default;
      instance = OSD({
        element: containerRef.current,
        tileSources: {
          type: 'image',
          url: imageUrl,
        },
        showNavigationControl: false,
        showNavigator: true,
        navigatorPosition: 'BOTTOM_LEFT',
        navigatorHeight: '72px',
        navigatorWidth: '58px',
        gestureSettingsMouse: {
          scrollToZoom: true,
          clickToZoom: false,
          dblClickToZoom: true,
        },
        animationTime: 0.35,
        minZoomLevel: 0.5,
        maxZoomLevel: 8,
        visibilityRatio: 0.4,
      });
      viewerRef.current = instance;
    });

    return () => {
      active = false;
      if (instance) {
        instance.destroy();
      }
      viewerRef.current = null;
    };
  }, [imageUrl]);

  useEffect(() => {
    viewerRef.current?.viewport.setRotation(rotation);
  }, [rotation]);

  const combinedFilter =
    preset === 'original'
      ? `contrast(${contrast}%) brightness(${brightness}%)`
      : PRESET_FILTERS[preset].css;

  async function executeCropOcr(): Promise<void> {
    if (!cropBox || !imageUrl || !stageRef.current || !onCropOcr) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (cropBox.w < 16 || cropBox.h < 16) return;

    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Gagal memuat gambar sumber untuk crop'));
        img.src = imageUrl;
      });

      // Map screen crop box onto the rendered image inside stage (approximation for unzoomed / fitted view)
      const canvas = document.createElement('canvas');
      const scaleX = img.naturalWidth / rect.width;
      const scaleY = img.naturalHeight / rect.height;

      // Preserve aspect fit calculation
      const imgAspect = img.naturalWidth / img.naturalHeight;
      const boxAspect = rect.width / rect.height;
      let renderW = rect.width;
      let renderH = rect.height;
      let offsetX = 0;
      let offsetY = 0;

      if (imgAspect > boxAspect) {
        renderH = rect.width / imgAspect;
        offsetY = (rect.height - renderH) / 2;
      } else {
        renderW = rect.height * imgAspect;
        offsetX = (rect.width - renderW) / 2;
      }

      const sx = Math.max(0, ((cropBox.x - offsetX) / renderW) * img.naturalWidth);
      const sy = Math.max(0, ((cropBox.y - offsetY) / renderH) * img.naturalHeight);
      const sw = Math.min(img.naturalWidth - sx, (cropBox.w / renderW) * img.naturalWidth || cropBox.w * scaleX);
      const sh = Math.min(img.naturalHeight - sy, (cropBox.h / renderH) * img.naturalHeight || cropBox.h * scaleY);

      if (sw < 10 || sh < 10) return;

      canvas.width = Math.min(1600, Math.round(sw));
      canvas.height = Math.min(1600, Math.round(sh));
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

      const dataUrl = canvas.toDataURL('image/webp', 0.9);
      setCropMode(false);
      setCropBox(null);
      onCropOcr(dataUrl);
    } catch {
      setCropMode(false);
      setCropBox(null);
    }
  }

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#1a1d1b] text-[#f2efe8]">
      {/* Slim Floating Viewer Toolbar */}
      <div className="z-20 flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-white/10 bg-[#141715]/95 px-2.5 py-1.5 text-[11px] backdrop-blur-md">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => viewerRef.current?.viewport.zoomBy(1.35)}
            title="Perbesar (Zoom In)"
            aria-label="Perbesar"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/10 hover:bg-white/10"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => viewerRef.current?.viewport.zoomBy(0.75)}
            title="Perkecil (Zoom Out)"
            aria-label="Perkecil"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/10 hover:bg-white/10"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              viewerRef.current?.viewport.goHome();
              setRotation(0);
              setFlipped(false);
            }}
            title="Reset posisi & rotasi"
            aria-label="Reset tampilan"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/10 hover:bg-white/10"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            title="Putar 90°"
            aria-label="Putar 90 derajat"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/10 hover:bg-white/10"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            title="Balik horizontal"
            aria-label="Balik horizontal"
            className={`inline-flex h-7 w-7 items-center justify-center rounded-md border transition ${
              flipped ? 'border-gold-400 bg-gold-500/20 text-gold-300' : 'border-white/10 hover:bg-white/10'
            }`}
          >
            <FlipHorizontal className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setRulerOn((v) => !v)}
            title="Penggaris bantu baca baris"
            className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 font-medium transition ${
              rulerOn ? 'border-gold-400 bg-gold-500/20 text-gold-300' : 'border-white/10 hover:bg-white/10'
            }`}
          >
            <Ruler className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Penggaris</span>
          </button>

          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            title="Lab restorasi visual kertas tua"
            className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 font-medium transition ${
              showFilters || preset !== 'original'
                ? 'border-gold-400 bg-gold-500/20 text-gold-300'
                : 'border-white/10 hover:bg-white/10'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Restorasi</span>
          </button>

          {onCropOcr && imageUrl ? (
            <button
              type="button"
              disabled={cropBusy}
              onClick={() => {
                setCropMode((v) => !v);
                setCropBox(null);
                if (!cropMode) viewerRef.current?.viewport.goHome(true);
              }}
              title="Sorot kotak area di manuskrip untuk OCR khusus area itu"
              className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 font-semibold transition ${
                cropMode
                  ? 'border-gold-400 bg-gold-500 text-emerald-950'
                  : 'border-white/10 hover:bg-white/10'
              }`}
            >
              <Crop className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{cropBusy ? 'OCR Area…' : 'Crop OCR'}</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Collapsible Visual Restoration Filter Bar */}
      {showFilters ? (
        <div className="z-20 flex flex-wrap items-center gap-2 border-b border-white/10 bg-[#191d1b] px-3 py-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1">
            {(Object.keys(PRESET_FILTERS) as PaperPreset[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setPreset(key)}
                className={`cursor-pointer rounded-full px-2.5 py-1 text-[10.5px] font-semibold transition ${
                  preset === key
                    ? 'bg-gold-500 text-emerald-950'
                    : 'bg-white/8 text-white/80 hover:bg-white/15'
                }`}
              >
                {PRESET_FILTERS[key].label}
              </button>
            ))}
          </div>
          {preset === 'original' ? (
            <div className="ml-auto flex items-center gap-3 text-[10.5px] text-white/75">
              <label className="flex items-center gap-1.5">
                Kontras
                <input
                  type="range"
                  min={60}
                  max={220}
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="w-20 accent-gold-400"
                />
              </label>
              <label className="flex items-center gap-1.5">
                Terang
                <input
                  type="range"
                  min={60}
                  max={160}
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="w-20 accent-gold-400"
                />
              </label>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Deep-Zoom OpenSeadragon Canvas Stage */}
      <div ref={stageRef} className="relative flex-1 overflow-hidden">
        {imageUrl ? (
          <div
            ref={containerRef}
            style={{
              filter: combinedFilter,
              transform: flipped ? 'scaleX(-1)' : undefined,
            }}
            className="h-full w-full"
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center text-white/50">
            <ImageOff className="h-10 w-10 opacity-40" />
            <p className="text-sm font-medium text-white/75">Belum ada halaman scan yang diunggah</p>
            <p className="max-w-xs text-xs">
              Klik <strong>Upload PDF / Gambar</strong> di bar atas untuk mulai memindai naskah.
            </p>
          </div>
        )}

        {/* Draggable Horizontal Line Ruler */}
        {rulerOn && imageUrl ? (
          <div
            style={{ top: `${rulerY}%` }}
            onPointerDown={(e) => {
              const stage = stageRef.current;
              if (!stage) return;
              const onMove = (ev: PointerEvent): void => {
                const r = stage.getBoundingClientRect();
                const pct = ((ev.clientY - r.top) / r.height) * 100;
                setRulerY(Math.max(4, Math.min(96, pct)));
              };
              const onUp = (): void => {
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', onUp);
              };
              window.addEventListener('pointermove', onMove);
              window.addEventListener('pointerup', onUp);
              e.stopPropagation();
            }}
            className="absolute inset-x-0 z-20 flex cursor-ns-resize items-center"
          >
            <div className="h-7 w-full border-y-2 border-gold-400/80 bg-gold-400/12 shadow-sm" />
            <span className="pointer-events-none absolute right-2 rounded bg-gold-500 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-950">
              ↕ Geser Baris
            </span>
          </div>
        ) : null}

        {/* Interactive Crop OCR Selection Layer */}
        {cropMode && imageUrl ? (
          <div
            onPointerDown={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = e.clientX - rect.left;
              const y = e.clientY - rect.top;
              dragOriginRef.current = { x, y };
              setCropBox({ x, y, w: 0, h: 0 });
            }}
            onPointerMove={(e) => {
              if (!dragOriginRef.current) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const cx = e.clientX - rect.left;
              const cy = e.clientY - rect.top;
              const ox = dragOriginRef.current.x;
              const oy = dragOriginRef.current.y;
              setCropBox({
                x: Math.min(ox, cx),
                y: Math.min(oy, cy),
                w: Math.abs(cx - ox),
                h: Math.abs(cy - oy),
              });
            }}
            onPointerUp={() => {
              dragOriginRef.current = null;
            }}
            className="absolute inset-0 z-30 cursor-crosshair bg-black/30"
          >
            <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-black/80 px-3.5 py-1 text-[11px] font-semibold text-gold-300 shadow-lg">
              Tarik kotak di area naskah yang ingin di-OCR khusus
            </div>
            {cropBox && cropBox.w > 8 && cropBox.h > 8 ? (
              <div
                style={{
                  left: cropBox.x,
                  top: cropBox.y,
                  width: cropBox.w,
                  height: cropBox.h,
                }}
                className="absolute border-2 border-gold-400 bg-gold-400/15 shadow-lg"
              >
                <button
                  type="button"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    void executeCropOcr();
                  }}
                  className="pointer-events-auto absolute -bottom-9 left-1/2 inline-flex -translate-x-1/2 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full bg-gold-500 px-3 py-1 text-[11px] font-bold text-emerald-950 shadow-xl hover:bg-gold-400"
                >
                  <Sparkles className="h-3 w-3" />
                  OCR Area Ini
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Interactive Lightweight GPU Laser Scan Overlay while OCR is active */}
        {(ocrScanning || cropBusy) && imageUrl ? (
          <div
            aria-live="polite"
            className="pointer-events-none absolute inset-0 z-25 overflow-hidden bg-emerald-950/12"
          >
            {/* Corner scanning reticles */}
            <span className="absolute top-3 left-3 h-5 w-5 border-t-2 border-l-2 border-gold-400/90" />
            <span className="absolute top-3 right-3 h-5 w-5 border-t-2 border-r-2 border-gold-400/90" />
            <span className="absolute bottom-3 left-3 h-5 w-5 border-b-2 border-l-2 border-gold-400/90" />
            <span className="absolute right-3 bottom-3 h-5 w-5 border-r-2 border-b-2 border-gold-400/90" />

            {/* Smooth GPU laser beam sweeping vertically */}
            <div className="ocr-scan-beam absolute inset-x-4 top-0 h-20">
              <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-gold-400 to-transparent shadow-[0_0_16px_2px_rgba(212,175,55,0.85)]" />
              <div className="h-16 w-full bg-gradient-to-b from-gold-400/20 to-transparent" />
            </div>

            {/* Live scanning status pill */}
            <div className="absolute top-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border border-gold-400/50 bg-[#0d1915]/90 px-3.5 py-1.5 text-[11px] font-semibold text-gold-200 shadow-lg backdrop-blur-xs">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-gold-400" />
              </span>
              <span>{cropBusy ? 'Memindai area potongan…' : 'Vision AI memindai manuskrip…'}</span>
              <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-white">
                {String(Math.floor(ocrElapsedSec / 60)).padStart(2, '0')}:
                {String(ocrElapsedSec % 60).padStart(2, '0')}
              </span>
            </div>
          </div>
        ) : null}

        {/* Subtle Page Indicator Badge */}
        {pageNumber ? (
          <div className="pointer-events-none absolute right-2.5 bottom-2.5 z-10 rounded-full bg-black/65 px-2.5 py-1 font-mono text-[10.5px] font-semibold text-white/85 backdrop-blur-xs">
            Scan Hlm {pageNumber}
          </div>
        ) : null}
      </div>
    </div>
  );
}
