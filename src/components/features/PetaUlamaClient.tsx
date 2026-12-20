'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { geoMercator, geoPath } from 'd3-geo';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import {
  ArrowRight,
  GitBranch,
  MapPin,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Users,
  X,
} from 'lucide-react';
import rawIndonesiaGeo from '@/lib/geo/indonesia-provinces.json';
import {
  ISLAND_PRESETS,
  formatProvinceDisplay,
  normalizeProvinceKey,
} from '@/lib/geo/province-match';
import type { UlamaMapRecord } from '@/lib/dal/peta';

interface IndonesiaProps {
  Propinsi?: string;
  kode?: number;
}

const geoCollection = rawIndonesiaGeo as unknown as FeatureCollection<Geometry, IndonesiaProps>;

const SVG_W = 1000;
const SVG_H = 420;

interface PetaUlamaClientProps {
  items: UlamaMapRecord[];
  fields: string[];
  source: 'database' | 'fallback';
}

export function PetaUlamaClient({ items, fields, source }: PetaUlamaClientProps) {
  const [selectedField, setSelectedField] = useState<string>('ALL');
  const [maxCentury, setMaxCentury] = useState<number>(21);
  const [playing, setPlaying] = useState(false);
  const [selectedProvince, setSelectedProvince] = useState<string | null>(null);
  const [hoveredProvince, setHoveredProvince] = useState<{
    key: string;
    label: string;
    count: number;
    x: number;
    y: number;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [presetId, setPresetId] = useState<string>('all');
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<{ x: number; y: number; origX: number; origY: number } | null>(null);

  // Chronological playback animation (Abad 16 -> 21)
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setMaxCentury((prev) => {
        if (prev >= 21) {
          setPlaying(false);
          return 21;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [playing]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((u) => {
      if (u.century && u.century > maxCentury) return false;
      if (selectedField !== 'ALL' && !u.primaryFields.includes(selectedField)) return false;
      if (q) {
        return (
          u.fullName.toLowerCase().includes(q) ||
          (u.arabicName ?? '').includes(q) ||
          (u.pesantrenName ?? '').toLowerCase().includes(q) ||
          u.provinceName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, maxCentury, searchQuery, selectedField]);

  const byProvince = useMemo(() => {
    const map = new Map<string, UlamaMapRecord[]>();
    for (const u of filteredItems) {
      const list = map.get(u.provinceKey) ?? [];
      list.push(u);
      map.set(u.provinceKey, list);
    }
    return map;
  }, [filteredItems]);

  const maxCount = useMemo(() => {
    let m = 1;
    for (const list of byProvince.values()) {
      if (list.length > m) m = list.length;
    }
    return m;
  }, [byProvince]);

  const { paths, centroids } = useMemo(() => {
    const projection = geoMercator().fitExtent(
      [
        [24, 20],
        [SVG_W - 24, SVG_H - 20],
      ],
      geoCollection,
    );
    const pathGen = geoPath().projection(projection);

    const pList: {
      id: string;
      key: string;
      label: string;
      d: string;
    }[] = [];
    const cList = new Map<string, [number, number]>();

    for (const feat of geoCollection.features as Feature<Geometry, IndonesiaProps>[]) {
      const rawName = feat.properties?.Propinsi ?? '';
      const key = normalizeProvinceKey(rawName);
      const d = pathGen(feat) ?? '';
      if (!d) continue;
      pList.push({
        id: `${key}-${feat.properties?.kode ?? rawName}`,
        key,
        label: formatProvinceDisplay(key),
        d,
      });
      const centroid = pathGen.centroid(feat);
      if (Number.isFinite(centroid[0]) && Number.isFinite(centroid[1])) {
        cList.set(key, centroid);
      }
    }
    return { paths: pList, centroids: cList };
  }, []);

  function applyPreset(id: string): void {
    const p = ISLAND_PRESETS.find((x) => x.id === id);
    if (!p) return;
    setPresetId(p.id);
    setZoom(p.scale);
    setPan({ x: p.translateX, y: p.translateY });
  }

  function resetView(): void {
    applyPreset('all');
  }

  function getProvinceFill(count: number, isSelected: boolean): string {
    if (isSelected) return 'var(--accent-gold)';
    if (count === 0) return 'var(--surface-elevated)';
    const ratio = Math.min(1, count / maxCount);
    if (ratio >= 0.75) return '#0c3b2e';
    if (ratio >= 0.4) return '#1d6450';
    return '#4d927b';
  }

  const drawerItems = selectedProvince ? (byProvince.get(selectedProvince) ?? []) : [];

  return (
    <div className="relative flex h-[calc(100dvh-114px)] min-h-[560px] w-full flex-col overflow-hidden bg-canvas text-fg">
      {/* Floating Top Glass Toolbar */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-2.5 border-b border-line bg-surface/90 px-4 py-2.5 backdrop-blur-md">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <div>
            <h1 className="font-serif text-lg font-semibold leading-tight text-fg sm:text-xl">
              Peta Ulama Nusantara
            </h1>
            <p className="text-[11px] text-fg-muted">
              <strong className="text-brand">{filteredItems.length}</strong> ulama ·{' '}
              <strong className="text-brand">{byProvince.size}</strong> provinsi aktif
              {source === 'fallback' ? ' · data kurasi awal' : ' · live PostgreSQL'}
            </p>
          </div>

          <div className="relative hidden sm:block">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-fg-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari ulama, kota, pesantren..."
              className="h-8 w-52 rounded-full border border-line bg-surface-soft pr-3 pl-8 text-xs text-fg outline-none focus:border-brand lg:w-60"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedField}
            onChange={(e) => setSelectedField(e.target.value)}
            aria-label="Filter bidang keilmuan"
            className="h-8 rounded-full border border-line bg-surface-soft px-3 text-xs font-medium text-fg outline-none focus:border-brand"
          >
            <option value="ALL">Semua Bidang</option>
            {fields.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>

          <Link
            href="/peta-sanad"
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand px-3.5 text-xs font-semibold text-brand-fg shadow-xs transition hover:bg-brand-hover"
          >
            <GitBranch className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Buka Peta Sanad</span>
            <span className="sm:hidden">Sanad</span>
          </Link>
        </div>
      </div>

      {/* Main Full-Viewport Interactive Map Stage */}
      <div
        className="relative flex-1 cursor-grab overflow-hidden active:cursor-grabbing"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button, a')) return;
          setDragging({ x: e.clientX, y: e.clientY, origX: pan.x, origY: pan.y });
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          setPan({
            x: dragging.origX + (e.clientX - dragging.x),
            y: dragging.origY + (e.clientY - dragging.y),
          });
        }}
        onPointerUp={() => setDragging(null)}
        onPointerLeave={() => {
          setDragging(null);
          setHoveredProvince(null);
        }}
        onWheel={(e) => {
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            setZoom((z) => Math.max(0.85, Math.min(4.2, z + (e.deltaY < 0 ? 0.25 : -0.25))));
          }
        }}
      >
        {/* Subtle Archipelago Coordinate Grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-45"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, var(--border-subtle) 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
        />

        {/* Island Quick-Jump Pills */}
        <div className="absolute top-3 left-3 z-10 flex max-w-[calc(100%-80px)] flex-wrap gap-1.5">
          {ISLAND_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold backdrop-blur-md transition ${
                presetId === p.id
                  ? 'border-brand bg-brand text-brand-fg shadow-xs'
                  : 'border-line bg-surface/85 text-fg-secondary hover:border-line-strong hover:text-fg'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Zoom Controls */}
        <div className="absolute top-3 right-3 z-10 flex flex-col gap-1 rounded-xl border border-line bg-surface/90 p-1 shadow-md backdrop-blur-md">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4.2, z + 0.35))}
            aria-label="Perbesar peta"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg transition hover:bg-surface-elevated"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.85, z - 0.35))}
            aria-label="Perkecil peta"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg transition hover:bg-surface-elevated"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={resetView}
            aria-label="Reset posisi peta"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg transition hover:bg-surface-elevated"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* D3-Geo Interactive Vector Map */}
        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className="h-full w-full select-none"
          role="img"
          aria-label="Peta persebaran ulama Nusantara di Indonesia"
        >
          <g
            style={{
              transform: `translate(${SVG_W / 2 + pan.x}px, ${SVG_H / 2 + pan.y}px) scale(${zoom}) translate(${-SVG_W / 2}px, ${-SVG_H / 2}px)`,
              transition: dragging ? 'none' : 'transform 450ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {paths.map((p) => {
              const list = byProvince.get(p.key) ?? [];
              const isSelected = selectedProvince === p.key;
              return (
                <path
                  key={p.id}
                  d={p.d}
                  fill={getProvinceFill(list.length, isSelected)}
                  stroke="var(--surface-card)"
                  strokeWidth={isSelected ? 1.5 : 0.75}
                  className="cursor-pointer transition-colors duration-200 hover:opacity-85"
                  onClick={() => setSelectedProvince(p.key)}
                  onMouseMove={(e) => {
                    setHoveredProvince({
                      key: p.key,
                      label: p.label,
                      count: list.length,
                      x: e.clientX,
                      y: e.clientY,
                    });
                  }}
                  onMouseLeave={() => setHoveredProvince(null)}
                />
              );
            })}

            {/* Pulsing Animated Pins on Provinces with Recorded Ulama */}
            {Array.from(byProvince.entries()).map(([key, list]) => {
              const c = centroids.get(key);
              if (!c || list.length === 0) return null;
              const radius = Math.min(10, 4.5 + list.length * 0.9);
              return (
                <g
                  key={`pin-${key}`}
                  className="cursor-pointer"
                  onClick={() => setSelectedProvince(key)}
                >
                  <circle
                    cx={c[0]}
                    cy={c[1]}
                    r={radius + 5}
                    fill="#d4b062"
                    fillOpacity={0.28}
                    className="animate-ping"
                    style={{ transformOrigin: `${c[0]}px ${c[1]}px`, animationDuration: '2.8s' }}
                  />
                  <circle
                    cx={c[0]}
                    cy={c[1]}
                    r={radius}
                    fill="#d4b062"
                    stroke="#0c3b2e"
                    strokeWidth={1.6}
                  />
                  <text
                    x={c[0]}
                    y={c[1] + 0.5}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="pointer-events-none fill-[#07261d] font-mono text-[6.5px] font-bold"
                  >
                    {list.length}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Floating Hover Tooltip */}
        {hoveredProvince ? (
          <div
            style={{
              left:
                typeof window !== 'undefined'
                  ? Math.min(window.innerWidth - 200, hoveredProvince.x + 14)
                  : hoveredProvince.x + 14,
              top: Math.max(12, hoveredProvince.y - 46),
            }}
            className="pointer-events-none fixed z-50 rounded-xl border border-line bg-surface px-3 py-2 text-xs shadow-xl"
          >
            <p className="font-semibold text-fg">{hoveredProvince.label}</p>
            <p className="text-[11px] text-fg-muted">
              {hoveredProvince.count > 0 ? (
                <>
                  <strong className="text-brand">{hoveredProvince.count}</strong> ulama terdata · klik untuk detail
                </>
              ) : (
                'Belum ada data ulama pada filter ini'
              )}
            </p>
          </div>
        ) : null}

        {/* Legend Card (Bottom Left) */}
        <div className="absolute bottom-18 left-3 z-10 hidden items-center gap-3 rounded-xl border border-line bg-surface/90 px-3 py-2 text-[10.5px] shadow-sm backdrop-blur-md sm:flex">
          <span className="font-semibold text-fg-muted">Kepadatan:</span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-xs bg-surface-elevated border border-line" />0
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#4d927b]" />Sedang
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#1d6450]" />Tinggi
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#0c3b2e]" />Pusat
          </span>
        </div>

        {/* Province Detail Slide-Over Drawer */}
        {selectedProvince ? (
          <aside
            aria-label={`Detail ulama provinsi ${formatProvinceDisplay(selectedProvince)}`}
            className="absolute inset-y-0 right-0 z-30 flex w-[min(370px,92vw)] flex-col border-l border-line bg-surface/96 shadow-2xl backdrop-blur-md"
          >
            <div className="flex items-start justify-between gap-2 border-b border-line p-4">
              <div>
                <p className="inline-flex items-center gap-1 text-[10.5px] font-bold tracking-wider text-accent-gold uppercase">
                  <MapPin className="h-3 w-3" />
                  Provinsi Terpilih
                </p>
                <h2 className="font-serif text-xl font-semibold text-fg">
                  {formatProvinceDisplay(selectedProvince)}
                </h2>
                <p className="text-xs text-fg-muted">
                  <Users className="mr-1 inline h-3.5 w-3.5" />
                  {drawerItems.length} ulama tercatat
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProvince(null)}
                aria-label="Tutup panel provinsi"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface-soft text-fg hover:bg-surface-elevated"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {drawerItems.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-line p-6 text-center text-xs text-fg-muted">
                  Belum ada data ulama dari provinsi ini pada filter abad/bidang saat ini.
                </div>
              ) : (
                <ul className="space-y-3">
                  {drawerItems.map((u) => (
                    <li
                      key={u.id}
                      className="rounded-2xl border border-line bg-surface-soft p-3.5 transition hover:border-gold-400"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            href={`/ulama/${u.slug}`}
                            className="font-serif text-[15px] font-semibold text-fg hover:text-brand"
                          >
                            {u.fullName}
                          </Link>
                          {u.arabicName ? (
                            <p lang="ar" dir="rtl" className="font-arab text-[14px] text-fg-muted">
                              {u.arabicName}
                            </p>
                          ) : null}
                        </div>
                        {u.hijriSpan ? (
                          <span className="shrink-0 rounded-full bg-accent-gold-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-accent-gold">
                            {u.hijriSpan}
                          </span>
                        ) : null}
                      </div>

                      {u.pesantrenName || u.regencyName ? (
                        <p className="mt-1.5 text-[11px] text-fg-muted">
                          {u.pesantrenName ?? u.regencyName}
                        </p>
                      ) : null}

                      <div className="mt-2 flex flex-wrap gap-1">
                        {u.primaryFields.slice(0, 3).map((f) => (
                          <span
                            key={f}
                            className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-semibold text-brand"
                          >
                            {f}
                          </span>
                        ))}
                        {u.worksCount > 0 ? (
                          <span className="rounded-full border border-line px-2 py-0.5 text-[10px] text-fg-muted">
                            {u.worksCount} karya
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-3 flex items-center gap-2 border-t border-line pt-2.5 text-[11px]">
                        <Link
                          href={`/ulama/${u.slug}`}
                          className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                        >
                          Biografi
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                        <Link
                          href={`/peta-sanad?focus=${u.slug}`}
                          className="ml-auto inline-flex items-center gap-1 font-semibold text-accent-gold hover:underline"
                        >
                          <GitBranch className="h-3 w-3" />
                          Lacak Sanad
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        ) : null}

        {/* Bottom Chronological Century Timeline Scrubber */}
        <div className="absolute inset-x-3 bottom-3 z-20 mx-auto flex max-w-2xl items-center gap-3 rounded-2xl border border-line bg-surface/92 px-4 py-2.5 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={() => {
              if (!playing && maxCentury >= 21) setMaxCentury(16);
              setPlaying((v) => !v);
            }}
            aria-label={playing ? 'Hentikan animasi abad' : 'Putar animasi persebaran abad'}
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-brand text-brand-fg transition hover:bg-brand-hover"
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="ml-0.5 h-3.5 w-3.5" />}
          </button>

          <div className="flex flex-1 flex-col gap-0.5">
            <div className="flex items-center justify-between text-[10.5px] font-semibold">
              <span className="text-fg-muted">Linimasa Persebaran</span>
              <span className="font-mono text-brand">
                Abad 16 – {maxCentury >= 21 ? 'Kini' : `Abad ${maxCentury} M`}
              </span>
            </div>
            <input
              type="range"
              min={16}
              max={21}
              step={1}
              value={maxCentury}
              onChange={(e) => {
                setPlaying(false);
                setMaxCentury(Number(e.target.value));
              }}
              aria-label="Filter hingga abad ke"
              className="h-1.5 w-full cursor-pointer accent-gold-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
