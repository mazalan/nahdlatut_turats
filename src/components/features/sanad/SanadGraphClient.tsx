'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import dagre from '@dagrejs/dagre';
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Compass,
  GitBranch,
  MapPin,
  Route,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { SanadEdgeRecord, SanadNodeRecord } from '@/lib/dal/peta';

type HighlightRole = 'none' | 'selected' | 'ancestor' | 'descendant' | 'path' | 'dim';
type LayoutDir = 'TB' | 'RL';

interface UlamaNodeData extends Record<string, unknown> {
  record: SanadNodeRecord;
  teacherCount: number;
  studentCount: number;
  role: HighlightRole;
  layoutDir: LayoutDir;
}

const NODE_W = 248;
const NODE_H = 128;

function UlamaSanadNode({ data }: NodeProps<Node<UlamaNodeData>>) {
  const { record, teacherCount, studentCount, role, layoutDir } = data;
  const isVertical = layoutDir === 'TB';

  const ringClass =
    role === 'selected'
      ? 'border-gold-400 bg-surface shadow-[0_0_0_3px_rgba(212,176,98,0.45),0_16px_38px_-12px_rgba(0,0,0,0.38)] scale-[1.03]'
      : role === 'path'
        ? 'border-gold-400 bg-accent-gold-soft/45 shadow-[0_0_0_2px_rgba(212,176,98,0.5),0_12px_28px_-10px_rgba(0,0,0,0.3)]'
        : role === 'ancestor'
          ? 'border-gold-500 bg-surface shadow-[0_0_0_2px_rgba(194,150,66,0.32)]'
          : role === 'descendant'
            ? 'border-emerald-600 bg-surface shadow-[0_0_0_2px_rgba(16,120,88,0.3)]'
            : role === 'dim'
              ? 'border-line bg-surface/60 opacity-30'
              : record.isHaramain
                ? 'border-gold-400/75 bg-surface shadow-md hover:border-gold-400'
                : 'border-line bg-surface shadow-md hover:border-brand';

  return (
    <div
      className={`group w-[248px] cursor-pointer rounded-2xl border p-3.5 text-left transition-all duration-250 ${ringClass}`}
    >
      <Handle
        type="target"
        position={isVertical ? Position.Top : Position.Right}
        className="!h-2.5 !w-2.5 !border-2 !border-surface !bg-gold-500"
      />

      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-bold tracking-wide uppercase ${
            record.isHaramain
              ? 'bg-accent-gold-soft text-accent-gold'
              : 'bg-brand-soft text-brand'
          }`}
        >
          <MapPin className="h-2.5 w-2.5" />
          {record.isHaramain ? 'Haramain' : record.regionLabel}
        </span>
        {record.hijriSpan ? (
          <span className="shrink-0 font-mono text-[10px] font-semibold text-fg-muted">
            {record.hijriSpan}
          </span>
        ) : null}
      </div>

      <p className="font-serif line-clamp-1 text-[14.5px] font-semibold leading-snug text-fg">
        {record.fullName}
      </p>
      {record.arabicName ? (
        <p lang="ar" dir="rtl" className="font-arab line-clamp-1 text-[13.5px] text-fg-muted">
          {record.arabicName}
        </p>
      ) : null}

      <div className="mt-2 flex items-center justify-between gap-1 border-t border-line pt-2 text-[10px] font-medium text-fg-muted">
        <span className="inline-flex items-center gap-1">
          <ArrowUp className="h-2.5 w-2.5 text-accent-gold" />
          {teacherCount} guru
        </span>
        <span className="inline-flex items-center gap-1">
          <ArrowDown className="h-2.5 w-2.5 text-brand" />
          {studentCount} murid
        </span>
        <span className="inline-flex items-center gap-1">
          <BookOpen className="h-2.5 w-2.5" />
          {record.worksCount}
        </span>
      </div>

      <Handle
        type="source"
        position={isVertical ? Position.Bottom : Position.Left}
        className="!h-2.5 !w-2.5 !border-2 !border-surface !bg-brand"
      />
    </div>
  );
}

const NODE_TYPES = { ulamaSanad: UlamaSanadNode };

function computeDagreLayout(
  nodes: SanadNodeRecord[],
  edges: SanadEdgeRecord[],
  direction: LayoutDir,
): Map<string, { x: number; y: number }> {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir: direction,
    ranksep: direction === 'TB' ? 88 : 96,
    nodesep: direction === 'TB' ? 46 : 38,
    marginx: 40,
    marginy: 40,
  });

  for (const n of nodes) {
    g.setNode(n.id, { width: NODE_W, height: NODE_H });
  }
  for (const e of edges) {
    g.setEdge(e.teacherId, e.studentId);
  }
  dagre.layout(g);

  const positions = new Map<string, { x: number; y: number }>();
  for (const n of nodes) {
    const pos = g.node(n.id);
    if (pos) {
      positions.set(n.id, { x: pos.x - NODE_W / 2, y: pos.y - NODE_H / 2 });
    }
  }
  return positions;
}

function findShortestSanadPath(
  startId: string,
  targetId: string,
  edges: SanadEdgeRecord[],
): { nodeIds: Set<string>; edgeIds: Set<string> } | null {
  if (startId === targetId) {
    return { nodeIds: new Set([startId]), edgeIds: new Set() };
  }
  const adj = new Map<string, { next: string; edgeId: string }[]>();
  for (const e of edges) {
    const tList = adj.get(e.teacherId) ?? [];
    tList.push({ next: e.studentId, edgeId: e.id });
    adj.set(e.teacherId, tList);

    const sList = adj.get(e.studentId) ?? [];
    sList.push({ next: e.teacherId, edgeId: e.id });
    adj.set(e.studentId, sList);
  }

  const visited = new Set<string>([startId]);
  const prev = new Map<string, { node: string; edgeId: string }>();
  const queue: string[] = [startId];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const neighbor of adj.get(curr) ?? []) {
      if (visited.has(neighbor.next)) continue;
      visited.add(neighbor.next);
      prev.set(neighbor.next, { node: curr, edgeId: neighbor.edgeId });
      if (neighbor.next === targetId) {
        const nodeIds = new Set<string>([targetId]);
        const edgeIds = new Set<string>();
        let ptr = targetId;
        while (ptr !== startId) {
          const step = prev.get(ptr);
          if (!step) break;
          edgeIds.add(step.edgeId);
          nodeIds.add(step.node);
          ptr = step.node;
        }
        return { nodeIds, edgeIds };
      }
      queue.push(neighbor.next);
    }
  }
  return null;
}

interface InnerProps {
  nodesData: SanadNodeRecord[];
  edgesData: SanadEdgeRecord[];
  fields: string[];
  source: 'database' | 'fallback';
  initialFocusSlug?: string;
}

function SanadGraphInner({
  nodesData,
  edgesData,
  fields,
  source,
  initialFocusSlug,
}: InnerProps) {
  const { fitView, setCenter } = useReactFlow();

  const [selectedField, setSelectedField] = useState<string>('ALL');
  const [layoutDir, setLayoutDir] = useState<LayoutDir>('TB');
  const [showMiniMap, setShowMiniMap] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [pathMode, setPathMode] = useState(false);
  const [pathStartId, setPathStartId] = useState<string>('');
  const [pathEndId, setPathEndId] = useState<string>('');

  const [selectedId, setSelectedId] = useState<string | null>(() => {
    if (!initialFocusSlug) return null;
    return nodesData.find((n) => n.slug === initialFocusSlug)?.id ?? null;
  });

  const filteredEdges = useMemo(
    () =>
      selectedField === 'ALL'
        ? edgesData
        : edgesData.filter((e) => e.sanadField.toLowerCase() === selectedField.toLowerCase()),
    [edgesData, selectedField],
  );

  const activeNodes = useMemo(() => {
    if (selectedField === 'ALL') return nodesData;
    const keep = new Set<string>();
    for (const e of filteredEdges) {
      keep.add(e.teacherId);
      keep.add(e.studentId);
    }
    return nodesData.filter((n) => keep.has(n.id));
  }, [filteredEdges, nodesData, selectedField]);

  const positions = useMemo(
    () => computeDagreLayout(activeNodes, filteredEdges, layoutDir),
    [activeNodes, filteredEdges, layoutDir],
  );

  // Compute ancestor (teachers up to Haramain) & descendant (students) sets
  const lineageHighlight = useMemo(() => {
    if (pathMode && pathStartId && pathEndId) {
      const path = findShortestSanadPath(pathStartId, pathEndId, filteredEdges);
      return {
        mode: 'path' as const,
        ancestors: new Set<string>(),
        descendants: new Set<string>(),
        pathNodes: path?.nodeIds ?? new Set<string>(),
        pathEdges: path?.edgeIds ?? new Set<string>(),
        notFound: path === null,
      };
    }

    const ancestors = new Set<string>();
    const descendants = new Set<string>();
    if (selectedId) {
      const upQueue = [selectedId];
      while (upQueue.length > 0) {
        const curr = upQueue.shift()!;
        for (const e of filteredEdges) {
          if (e.studentId === curr && !ancestors.has(e.teacherId)) {
            ancestors.add(e.teacherId);
            upQueue.push(e.teacherId);
          }
        }
      }
      const downQueue = [selectedId];
      while (downQueue.length > 0) {
        const curr = downQueue.shift()!;
        for (const e of filteredEdges) {
          if (e.teacherId === curr && !descendants.has(e.studentId)) {
            descendants.add(e.studentId);
            downQueue.push(e.studentId);
          }
        }
      }
    }

    return {
      mode: 'select' as const,
      ancestors,
      descendants,
      pathNodes: new Set<string>(),
      pathEdges: new Set<string>(),
      notFound: false,
    };
  }, [filteredEdges, pathEndId, pathMode, pathStartId, selectedId]);

  const teacherCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of filteredEdges) m.set(e.studentId, (m.get(e.studentId) ?? 0) + 1);
    return m;
  }, [filteredEdges]);

  const studentCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of filteredEdges) m.set(e.teacherId, (m.get(e.teacherId) ?? 0) + 1);
    return m;
  }, [filteredEdges]);

  const flowNodes: Node<UlamaNodeData>[] = useMemo(() => {
    const hasFocus =
      (lineageHighlight.mode === 'path' && lineageHighlight.pathNodes.size > 0) ||
      selectedId !== null;

    return activeNodes.map((record) => {
      let role: HighlightRole = 'none';
      if (lineageHighlight.mode === 'path' && pathStartId && pathEndId) {
        role = lineageHighlight.pathNodes.has(record.id) ? 'path' : 'dim';
      } else if (hasFocus && selectedId) {
        if (record.id === selectedId) role = 'selected';
        else if (lineageHighlight.ancestors.has(record.id)) role = 'ancestor';
        else if (lineageHighlight.descendants.has(record.id)) role = 'descendant';
        else role = 'dim';
      }

      return {
        id: record.id,
        type: 'ulamaSanad',
        position: positions.get(record.id) ?? { x: 0, y: 0 },
        data: {
          record,
          teacherCount: teacherCounts.get(record.id) ?? 0,
          studentCount: studentCounts.get(record.id) ?? 0,
          role,
          layoutDir,
        },
      };
    });
  }, [
    activeNodes,
    layoutDir,
    lineageHighlight,
    pathEndId,
    pathStartId,
    positions,
    selectedId,
    studentCounts,
    teacherCounts,
  ]);

  const flowEdges: Edge[] = useMemo(() => {
    const hasFocus =
      (lineageHighlight.mode === 'path' && lineageHighlight.pathNodes.size > 0) ||
      selectedId !== null;

    return filteredEdges.map((e) => {
      const isPathEdge =
        lineageHighlight.mode === 'path' && lineageHighlight.pathEdges.has(e.id);
      const isAncestorEdge =
        selectedId !== null &&
        (e.studentId === selectedId || lineageHighlight.ancestors.has(e.studentId)) &&
        lineageHighlight.ancestors.has(e.teacherId);
      const isDescEdge =
        selectedId !== null &&
        (e.teacherId === selectedId || lineageHighlight.descendants.has(e.teacherId)) &&
        lineageHighlight.descendants.has(e.studentId);

      const stroke = isPathEdge
        ? '#d4b062'
        : isAncestorEdge
          ? '#c29642'
          : isDescEdge
            ? '#1e8a67'
            : hasFocus
              ? 'var(--border-subtle)'
              : '#94a3b8';

      const active = isPathEdge || isAncestorEdge || isDescEdge;

      return {
        id: e.id,
        source: e.teacherId,
        target: e.studentId,
        type: 'smoothstep',
        label: active || !hasFocus ? e.sanadField : undefined,
        animated: active || !hasFocus,
        style: {
          stroke,
          strokeWidth: active ? 2.8 : 1.5,
          opacity: !hasFocus || active ? 1 : 0.22,
        },
        labelStyle: {
          fontSize: 10,
          fontWeight: 700,
          fill: 'var(--text-secondary)',
        },
        labelBgStyle: {
          fill: 'var(--surface-card)',
          fillOpacity: 0.92,
        },
        labelBgPadding: [6, 3],
        labelBgBorderRadius: 6,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: stroke,
          width: active ? 18 : 14,
          height: active ? 18 : 14,
        },
      };
    });
  }, [filteredEdges, lineageHighlight, selectedId]);

  const flyToNode = useCallback(
    (id: string) => {
      const pos = positions.get(id);
      if (!pos) return;
      setSelectedId(id);
      void setCenter(pos.x + NODE_W / 2, pos.y + NODE_H / 2, {
        zoom: 1.08,
        duration: 550,
      });
    },
    [positions, setCenter],
  );

  // Auto-focus initial ulama when linked from /peta-ulama?focus=slug
  useEffect(() => {
    if (!initialFocusSlug) return;
    const found = nodesData.find((n) => n.slug === initialFocusSlug);
    if (!found) return;
    const t = window.setTimeout(() => flyToNode(found.id), 350);
    return () => window.clearTimeout(t);
  }, [flyToNode, initialFocusSlug, nodesData]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return activeNodes
      .filter(
        (n) =>
          n.fullName.toLowerCase().includes(q) ||
          (n.arabicName ?? '').includes(q) ||
          n.regionLabel.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [activeNodes, searchQuery]);

  const selectedRecord = useMemo(
    () => (selectedId ? (nodesData.find((n) => n.id === selectedId) ?? null) : null),
    [nodesData, selectedId],
  );

  const selectedTeachers = useMemo(() => {
    if (!selectedRecord) return [];
    return filteredEdges
      .filter((e) => e.studentId === selectedRecord.id)
      .map((e) => ({
        edge: e,
        node: nodesData.find((n) => n.id === e.teacherId),
      }))
      .filter((x): x is { edge: SanadEdgeRecord; node: SanadNodeRecord } => Boolean(x.node));
  }, [filteredEdges, nodesData, selectedRecord]);

  const selectedStudents = useMemo(() => {
    if (!selectedRecord) return [];
    return filteredEdges
      .filter((e) => e.teacherId === selectedRecord.id)
      .map((e) => ({
        edge: e,
        node: nodesData.find((n) => n.id === e.studentId),
      }))
      .filter((x): x is { edge: SanadEdgeRecord; node: SanadNodeRecord } => Boolean(x.node));
  }, [filteredEdges, nodesData, selectedRecord]);

  return (
    <div className="relative flex h-[calc(100dvh-114px)] min-h-[580px] w-full flex-col overflow-hidden bg-canvas text-fg">
      {/* Top Floating Glass Toolbar */}
      <header className="z-20 flex flex-wrap items-center justify-between gap-2.5 border-b border-line bg-surface/92 px-4 py-2.5 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h1 className="font-serif text-lg font-semibold leading-tight text-fg sm:text-xl">
              Peta Sanad Ulama Nusantara
            </h1>
            <p className="text-[11px] text-fg-muted">
              <strong className="text-brand">{activeNodes.length}</strong> simpul ·{' '}
              <strong className="text-accent-gold">{filteredEdges.length}</strong> mata rantai
              {source === 'fallback' ? ' · kurasi awal' : ' · live PostgreSQL'}
            </p>
          </div>

          <div className="relative hidden md:block">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-fg-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari & terbang ke ulama..."
              className="h-8 w-52 rounded-full border border-line bg-surface-soft pr-3 pl-8 text-xs text-fg outline-none focus:border-brand"
            />
            {searchMatches.length > 0 ? (
              <ul className="absolute right-0 left-0 z-40 mt-1.5 overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-xl">
                {searchMatches.map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        flyToNode(m.id);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition hover:bg-surface-elevated"
                    >
                      <span className="truncate font-medium text-fg">{m.fullName}</span>
                      <span className="ml-2 shrink-0 text-[10px] text-fg-muted">{m.regionLabel}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={selectedField}
            onChange={(e) => setSelectedField(e.target.value)}
            aria-label="Filter bidang sanad"
            className="h-8 rounded-full border border-line bg-surface-soft px-3 text-xs font-medium text-fg outline-none focus:border-brand"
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
            onClick={() => {
              const nextDir: LayoutDir = layoutDir === 'TB' ? 'RL' : 'TB';
              setLayoutDir(nextDir);
              window.setTimeout(() => void fitView({ padding: 0.18, duration: 400 }), 80);
            }}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface-soft px-3 text-xs font-semibold text-fg transition hover:border-line-strong"
          >
            {layoutDir === 'TB' ? (
              <>
                <ArrowDown className="h-3.5 w-3.5 text-brand" />
                <span className="hidden sm:inline">Atas→Bawah</span>
              </>
            ) : (
              <>
                <ArrowLeft className="h-3.5 w-3.5 text-accent-gold" />
                <span className="hidden sm:inline">Kanan→Kiri (RTL)</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setPathMode((v) => !v);
              setSelectedId(null);
            }}
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition ${
              pathMode
                ? 'border-gold-400 bg-gold-500 text-emerald-950'
                : 'border-line bg-surface-soft text-fg hover:border-line-strong'
            }`}
          >
            <Route className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Lacak Jalur</span>
          </button>

          <button
            type="button"
            onClick={() => setShowMiniMap((v) => !v)}
            className="hidden h-8 cursor-pointer items-center rounded-full border border-line bg-surface-soft px-2.5 text-xs font-medium text-fg-secondary transition hover:text-fg sm:inline-flex"
          >
            {showMiniMap ? 'Sembunyi Peta' : 'MiniMap'}
          </button>

          <Link
            href="/peta-ulama"
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand px-3 text-xs font-semibold text-brand-fg transition hover:bg-brand-hover"
          >
            <Compass className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Peta Ulama</span>
          </Link>
        </div>
      </header>

      {/* Optional Pathfinder Bar */}
      {pathMode ? (
        <div className="z-20 flex flex-wrap items-center gap-2 border-b border-gold-400/40 bg-accent-gold-soft/55 px-4 py-2 text-xs">
          <Sparkles className="h-3.5 w-3.5 text-accent-gold" />
          <span className="font-semibold text-fg">Lacak Hubungan Sanad:</span>
          <select
            value={pathStartId}
            onChange={(e) => setPathStartId(e.target.value)}
            className="h-8 rounded-lg border border-line bg-surface px-2.5 text-xs text-fg"
          >
            <option value="">Pilih Ulama A…</option>
            {activeNodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.fullName}
              </option>
            ))}
          </select>
          <span className="text-fg-muted">↔</span>
          <select
            value={pathEndId}
            onChange={(e) => setPathEndId(e.target.value)}
            className="h-8 rounded-lg border border-line bg-surface px-2.5 text-xs text-fg"
          >
            <option value="">Pilih Ulama B…</option>
            {activeNodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.fullName}
              </option>
            ))}
          </select>
          {pathStartId && pathEndId && lineageHighlight.notFound ? (
            <span className="font-medium text-rose-700 dark:text-rose-300">
              Tidak ditemukan jalur sanad pada filter bidang ini.
            </span>
          ) : null}
          {pathStartId && pathEndId && !lineageHighlight.notFound ? (
            <span className="font-semibold text-brand">
              ✓ Jalur terhubung ({lineageHighlight.pathNodes.size} tokoh)
            </span>
          ) : null}
        </div>
      ) : null}

      {/* Main Infinite Interactive Canvas */}
      <div className="relative flex-1">
        <ReactFlow
          nodes={flowNodes}
          edges={flowEdges}
          nodeTypes={NODE_TYPES}
          fitView
          fitViewOptions={{ padding: 0.18 }}
          minZoom={0.25}
          maxZoom={2.0}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable
          onNodeClick={(_evt, node) => {
            if (!pathMode) setSelectedId(node.id);
          }}
          onPaneClick={() => setSelectedId(null)}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color="var(--border-subtle)" />
          <Controls
            showInteractive={false}
            className="!rounded-xl !border !border-line !bg-surface !shadow-lg"
          />
          {showMiniMap ? (
            <MiniMap
              pannable
              zoomable
              nodeColor={(n) => {
                const d = n.data as UlamaNodeData;
                if (d.role === 'selected' || d.role === 'path' || d.role === 'ancestor') return '#c29642';
                if (d.role === 'descendant') return '#0c3b2e';
                return d.record.isHaramain ? '#d4b062' : '#4d927b';
              }}
              className="!rounded-xl !border !border-line !bg-surface/92 !shadow-lg"
            />
          ) : null}
        </ReactFlow>

        {/* Subtle Interactive Legend */}
        <div className="pointer-events-none absolute bottom-4 left-14 z-10 hidden items-center gap-3 rounded-xl border border-line bg-surface/90 px-3 py-1.5 text-[10.5px] shadow-sm backdrop-blur-md md:flex">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-gold-500" />
            Jalur Guru / Haramain
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-700" />
            Jalur Murid / Penerus
          </span>
        </div>

        {/* Slide-Over Dossier Drawer for Selected Ulama */}
        {selectedRecord ? (
          <aside className="absolute inset-y-0 right-0 z-30 flex w-[min(370px,92vw)] flex-col border-l border-line bg-surface/97 shadow-2xl backdrop-blur-md">
            <div className="flex items-start justify-between gap-2 border-b border-line p-4">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1 text-[10px] font-bold tracking-wider text-accent-gold uppercase">
                  <GitBranch className="h-3 w-3" />
                  Simpul Sanad Terpilih
                </p>
                <h2 className="font-serif mt-0.5 text-lg font-semibold leading-snug text-fg">
                  {selectedRecord.fullName}
                </h2>
                {selectedRecord.arabicName ? (
                  <p lang="ar" dir="rtl" className="font-arab text-[15px] text-fg-muted">
                    {selectedRecord.arabicName}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Tutup dossier ulama"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-soft text-fg hover:bg-surface-elevated"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
              <div className="flex flex-wrap gap-1.5">
                <span className="rounded-full bg-brand-soft px-2.5 py-0.5 font-semibold text-brand">
                  {selectedRecord.regionLabel}
                </span>
                {selectedRecord.hijriSpan ? (
                  <span className="rounded-full bg-accent-gold-soft px-2.5 py-0.5 font-mono font-semibold text-accent-gold">
                    {selectedRecord.hijriSpan}
                  </span>
                ) : null}
                <span className="rounded-full border border-line px-2.5 py-0.5 text-fg-muted">
                  {selectedRecord.worksCount} karya
                </span>
              </div>

              {selectedRecord.bioExcerpt ? (
                <p className="leading-relaxed text-fg-secondary">{selectedRecord.bioExcerpt}</p>
              ) : null}

              <div>
                <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-accent-gold uppercase">
                  <ArrowUp className="h-3.5 w-3.5" />
                  Rantai Guru ({selectedTeachers.length})
                </h3>
                {selectedTeachers.length === 0 ? (
                  <p className="text-[11px] text-fg-muted">Simpul puncak (belum ada guru tercatat di filter ini).</p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedTeachers.map(({ edge, node }) => (
                      <button
                        key={edge.id}
                        type="button"
                        onClick={() => flyToNode(node.id)}
                        className="flex w-full cursor-pointer items-start justify-between gap-2 rounded-xl border border-gold-400/35 bg-surface-soft p-2.5 text-left transition hover:border-gold-400"
                      >
                        <div>
                          <p className="font-semibold text-fg">{node.fullName}</p>
                          <p className="text-[10.5px] text-fg-muted">
                            {edge.sanadField}
                            {edge.sourceNote ? ` · ${edge.sourceNote}` : ''}
                          </p>
                        </div>
                        <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-gold" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-brand uppercase">
                  <ArrowDown className="h-3.5 w-3.5" />
                  Rantai Murid ({selectedStudents.length})
                </h3>
                {selectedStudents.length === 0 ? (
                  <p className="text-[11px] text-fg-muted">Belum ada murid tercatat pada filter ini.</p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedStudents.map(({ edge, node }) => (
                      <button
                        key={edge.id}
                        type="button"
                        onClick={() => flyToNode(node.id)}
                        className="flex w-full cursor-pointer items-start justify-between gap-2 rounded-xl border border-emerald-700/25 bg-surface-soft p-2.5 text-left transition hover:border-brand"
                      >
                        <div>
                          <p className="font-semibold text-fg">{node.fullName}</p>
                          <p className="text-[10.5px] text-fg-muted">
                            {edge.sanadField}
                            {edge.sourceNote ? ` · ${edge.sourceNote}` : ''}
                          </p>
                        </div>
                        <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 border-t border-line p-3.5">
              <Link
                href={`/ulama/${selectedRecord.slug}`}
                className="inline-flex h-9 flex-1 items-center justify-center rounded-full bg-brand text-xs font-semibold text-brand-fg transition hover:bg-brand-hover"
              >
                Buka Biografi Lengkap →
              </Link>
              <Link
                href="/peta-ulama"
                className="inline-flex h-9 items-center justify-center rounded-full border border-line bg-surface-soft px-3.5 text-xs font-semibold text-fg transition hover:border-line-strong"
              >
                Peta
              </Link>
            </div>
          </aside>
        ) : null}
      </div>
    </div>
  );
}

export function SanadGraphClient(props: InnerProps) {
  return (
    <ReactFlowProvider>
      <SanadGraphInner {...props} />
    </ReactFlowProvider>
  );
}
