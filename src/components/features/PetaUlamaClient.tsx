'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useTheme } from 'next-themes';
import * as maplibregl from 'maplibre-gl';
import {
  ArrowLeft,
  ArrowRight,
  GitBranch,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { AppearanceControl } from '@/components/ui/AppearanceControl';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import type { UlamaMapRecord } from '@/lib/dal/peta';
import {
  buildCurvedArc,
  MAKKAH_COORD,
  MAP_CAMERA_PRESETS,
  PROVINCE_COORDS,
} from '@/lib/geo/coordinates';
import { formatProvinceDisplay } from '@/lib/geo/province-match';

const BASEMAP_STYLES = {
  white: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
  light: 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json',
  dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
} as const;

interface PetaUlamaClientProps {
  items: UlamaMapRecord[];
  fields: string[];
  source: 'database' | 'fallback';
}

export function PetaUlamaClient({ items, fields, source }: PetaUlamaClientProps) {
  const { theme, resolvedTheme } = useTheme();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  const [selectedField, setSelectedField] = useState<string>('ALL');
  const [maxCentury, setMaxCentury] = useState<number>(21);
  const [playing, setPlaying] = useState(false);
  const [selectedProvince, setSelectedProvince] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [presetId, setPresetId] = useState<string>('all');
  const [showArcs, setShowArcs] = useState(true);
  const [mapReady, setMapReady] = useState(false);

  const activeStyleKey: keyof typeof BASEMAP_STYLES =
    resolvedTheme === 'dark' ? 'dark' : theme === 'white' ? 'white' : 'light';
  const activeStyleUrl = BASEMAP_STYLES[activeStyleKey];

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
    }, 950);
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

  // Initialize MapLibre GL map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    // Serve MapLibre Web Worker from same-origin static path so Next.js Turbopack
    // bundling and strict CSP never break blob-worker instantiation.
    maplibregl.setWorkerUrl('/workers/maplibre-gl-worker.mjs');

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: activeStyleUrl,
      center: [115.5, -2.5],
      zoom: 4.15,
      pitch: 18,
      attributionControl: false,
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
    map.on('load', () => {
      setMapReady(true);
    });

    mapRef.current = map;
    return () => {
      for (const m of markersRef.current) m.remove();
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // Intentionally run once; style changes handled in separate effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dynamically switch basemap style when site theme changes (Putih / Krem / Gelap)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    setMapReady(false);
    map.setStyle(activeStyleUrl);
    map.once('style.load', () => {
      setMapReady(true);
    });
  }, [activeStyleUrl]);

  // Render glowing curved Rihlah/Sanad arcs linking Nusantara -> Makkah al-Mukarramah
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const sourceId = 'sanad-rihlah-arcs';
    const layerId = 'sanad-rihlah-arcs-layer';

    if (map.getLayer(layerId)) map.removeLayer(layerId);
    if (map.getSource(sourceId)) map.removeSource(sourceId);

    if (!showArcs) return;

    const features = Array.from(byProvince.keys())
      .map((key) => {
        const coord = PROVINCE_COORDS[key];
        if (!coord) return null;
        return {
          type: 'Feature' as const,
          properties: { key },
          geometry: {
            type: 'LineString' as const,
            coordinates: buildCurvedArc(coord, MAKKAH_COORD),
          },
        };
      })
      .filter((f): f is NonNullable<typeof f> => f !== null);

    map.addSource(sourceId, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features },
    });

    map.addLayer({
      id: layerId,
      type: 'line',
      source: sourceId,
      paint: {
        'line-color': activeStyleKey === 'dark' ? '#e0be73' : '#c29642',
        'line-width': 2,
        'line-opacity': activeStyleKey === 'dark' ? 0.65 : 0.72,
        'line-dasharray': [2, 2],
      },
    });
  }, [activeStyleKey, byProvince, mapReady, showArcs]);

  // Render interactive pulsing markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    for (const m of markersRef.current) m.remove();
    markersRef.current = [];

    // Makkah al-Mukarramah anchor marker
    if (showArcs) {
      const mkEl = document.createElement('div');
      mkEl.className = 'flex items-center gap-1 rounded-full border-2 border-[#d4b062] bg-[#0c3b2e] px-2.5 py-1 text-[10px] font-bold text-[#f6e9c8] shadow-lg whitespace-nowrap';
      mkEl.textContent = '۞ Makkah al-Mukarramah';
      const mkMarker = new maplibregl.Marker({ element: mkEl })
        .setLngLat(MAKKAH_COORD)
        .addTo(map);
      markersRef.current.push(mkMarker);
    }

    for (const [key, list] of byProvince.entries()) {
      const coord = PROVINCE_COORDS[key];
      if (!coord || list.length === 0) continue;

      const isSelected = selectedProvince === key;
      const size = Math.min(44, 28 + list.length * 2.2);

      const el = document.createElement('button');
      el.type = 'button';
      el.setAttribute('aria-label', `${formatProvinceDisplay(key)}: ${list.length} ulama`);
      el.style.width = `${size}px`;
      el.style.height = `${size}px`;
      el.className = `group relative flex cursor-pointer items-center justify-center rounded-full border-2 font-mono text-xs font-bold shadow-xl transition-transform hover:scale-115 ${
        isSelected
          ? 'border-[#0c3b2e] bg-[#d4b062] text-[#07261d] scale-115'
          : 'border-[#d4b062] bg-[#0c3b2e] text-[#fdfbf6]'
      }`;

      const pulse = document.createElement('span');
      pulse.className = 'pointer-events-none absolute -inset-1.5 rounded-full bg-[#d4b062]/35 animate-ping';
      pulse.style.animationDuration = '2.8s';
      el.appendChild(pulse);

      const label = document.createElement('span');
      label.className = 'relative z-10';
      label.textContent = String(list.length);
      el.appendChild(label);

      el.addEventListener('click', (evt) => {
        evt.stopPropagation();
        setSelectedProvince(key);
        map.flyTo({ center: coord, zoom: Math.max(map.getZoom(), 6.1), duration: 750 });
      });

      const popup = new maplibregl.Popup({
        offset: size / 2 + 6,
        closeButton: false,
        closeOnClick: false,
      }).setHTML(
        `<div style="font-size:11.5px;line-height:1.4"><strong>${formatProvinceDisplay(key)}</strong><br/><span style="opacity:0.75">${list.length} ulama terdata · klik untuk detail</span></div>`,
      );

      el.addEventListener('mouseenter', () => {
        popup.setLngLat(coord).addTo(map);
      });
      el.addEventListener('mouseleave', () => {
        popup.remove();
      });

      const marker = new maplibregl.Marker({ element: el }).setLngLat(coord).addTo(map);
      markersRef.current.push(marker);
    }
  }, [byProvince, selectedProvince, showArcs]);

  function flyToPreset(id: string): void {
    const preset = MAP_CAMERA_PRESETS.find((p) => p.id === id);
    const map = mapRef.current;
    if (!preset || !map) return;
    setPresetId(preset.id);
    map.flyTo({
      center: preset.center,
      zoom: preset.zoom,
      pitch: preset.pitch ?? 18,
      duration: 950,
    });
  }

  const drawerItems = selectedProvince ? (byProvince.get(selectedProvince) ?? []) : [];

  return (
    <div className="fixed inset-0 z-40 h-dvh w-screen overflow-hidden bg-canvas text-fg">
      {/* FULL-VIEWPORT MAPLIBRE GL JS CANVAS */}
      <div ref={mapContainerRef} className="h-full w-full" />

      {/* FLOATING TOP-LEFT PILL: Back + Title + Search */}
      <div className="fixed top-[max(14px,env(safe-area-inset-top))] left-3 z-30 flex max-w-[calc(100vw-155px)] items-center gap-2 rounded-full border border-line bg-surface/92 px-2.5 py-1.5 shadow-lg backdrop-blur-md sm:left-4 sm:gap-3 sm:px-3">
        <Link
          href="/"
          aria-label="Kembali ke Beranda"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-soft text-fg transition hover:border-brand hover:text-brand"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>

        <div className="min-w-0 pr-1">
          <h1 className="font-serif truncate text-sm font-semibold leading-none text-fg sm:text-[15px]">
            Peta Ulama Nusantara
          </h1>
          <p className="mt-0.5 truncate text-[10px] text-fg-muted">
            {filteredItems.length} ulama · {byProvince.size} provinsi
            {source === 'fallback' ? ' · kurasi awal' : ''}
          </p>
        </div>

        <div className="relative hidden md:block">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-fg-muted" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari ulama / kota..."
            className="h-8 w-44 rounded-full border border-line bg-surface-soft pr-3 pl-8 text-xs text-fg outline-none focus:border-brand"
          />
        </div>
      </div>

      {/* FLOATING TOP-RIGHT PILL: Field Filter + Aa + Theme + Peta Sanad */}
      <div className="fixed top-[max(14px,env(safe-area-inset-top))] right-3 z-30 flex items-center gap-1.5 rounded-full border border-line bg-surface/92 p-1.5 shadow-lg backdrop-blur-md sm:right-4">
        <select
          value={selectedField}
          onChange={(e) => setSelectedField(e.target.value)}
          aria-label="Filter bidang"
          className="hidden h-8 rounded-full border border-line bg-surface-soft px-2.5 text-xs font-medium text-fg outline-none sm:block"
        >
          <option value="ALL">Semua Bidang</option>
          {fields.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setShowArcs((v) => !v)}
          className={`hidden h-8 cursor-pointer items-center rounded-full border px-2.5 text-[11px] font-semibold transition lg:inline-flex ${
            showArcs
              ? 'border-gold-400 bg-accent-gold-soft text-accent-gold'
              : 'border-line bg-surface-soft text-fg-muted'
          }`}
        >
          Jalur Rihlah
        </button>

        <AppearanceControl className="h-8 w-8 rounded-full border-transparent bg-surface-soft" />
        <ThemeToggle className="h-8 w-8 rounded-full border-transparent bg-surface-soft" />

        <Link
          href="/peta-sanad"
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand px-3 text-xs font-semibold text-brand-fg transition hover:bg-brand-hover"
        >
          <GitBranch className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Peta Sanad</span>
        </Link>
      </div>

      {/* FLOATING ISLAND QUICK-FLY PILLS (Top-Center/Below Header on Desktop) */}
      <div className="fixed top-18 left-3 z-20 flex max-w-[calc(100vw-24px)] flex-wrap gap-1.5 sm:left-4">
        {MAP_CAMERA_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => flyToPreset(p.id)}
            className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold shadow-sm backdrop-blur-md transition ${
              presetId === p.id
                ? 'border-brand bg-brand text-brand-fg'
                : 'border-line bg-surface/88 text-fg-secondary hover:border-line-strong hover:text-fg'
            }`}
          >
            {p.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => flyToPreset('all')}
          title="Reset kamera"
          aria-label="Reset kamera"
          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-line bg-surface/88 text-fg shadow-sm backdrop-blur-md hover:border-brand"
        >
          <RotateCcw className="h-3 w-3" />
        </button>
      </div>

      {/* FLOATING BOTTOM-CENTER TIMELINE SCRUBBER */}
      <div className="fixed bottom-[max(14px,env(safe-area-inset-bottom))] left-1/2 z-20 flex w-[min(480px,calc(100vw-24px))] -translate-x-1/2 items-center gap-3 rounded-full border border-line bg-surface/94 px-4 py-2 shadow-2xl backdrop-blur-md">
        <button
          type="button"
          onClick={() => {
            if (!playing && maxCentury >= 21) setMaxCentury(16);
            setPlaying((v) => !v);
          }}
          aria-label={playing ? 'Hentikan animasi abad' : 'Putar animasi abad'}
          className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-brand text-brand-fg transition hover:bg-brand-hover"
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="ml-0.5 h-3.5 w-3.5" />}
        </button>

        <div className="flex flex-1 flex-col">
          <div className="flex items-center justify-between text-[10px] font-semibold">
            <span className="text-fg-muted">Linimasa Persebaran</span>
            <span className="font-mono text-brand">
              Abad 16 – {maxCentury >= 21 ? 'Kini' : `${maxCentury} M`}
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

      {/* RIGHT SLIDE-OVER PROVINCE DETAIL DRAWER */}
      {selectedProvince ? (
        <aside className="fixed inset-y-0 right-0 z-40 flex w-[min(370px,92vw)] flex-col border-l border-line bg-surface/97 shadow-2xl backdrop-blur-lg">
          <div className="flex items-start justify-between gap-2 border-b border-line p-5">
            <div>
              <p className="inline-flex items-center gap-1 text-[10px] font-bold tracking-wider text-accent-gold uppercase">
                <MapPin className="h-3 w-3" />
                Wilayah Terpilih
              </p>
              <h2 className="font-serif mt-0.5 text-xl font-semibold text-fg">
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
              aria-label="Tutup panel wilayah"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface-soft text-fg hover:bg-surface-elevated"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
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
                    <p className="mt-1 text-[11px] text-fg-muted">
                      {u.pesantrenName ?? u.regencyName}
                    </p>
                  ) : null}
                  <div className="mt-2.5 flex items-center gap-2 border-t border-line pt-2.5 text-[11px]">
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
          </div>
        </aside>
      ) : null}
    </div>
  );
}
