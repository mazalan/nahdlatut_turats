'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useTheme } from 'next-themes';
import ELK, { type ElkNode } from 'elkjs/lib/elk.bundled.js';
import { toPng } from 'html-to-image';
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
  Download,
  GitBranch,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Route,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppearanceControl } from '@/components/ui/AppearanceControl';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import type { SanadEdgeRecord, SanadNodeRecord } from '@/lib/dal/peta';

type HighlightRole = 'none' | 'selected' | 'ancestor' | 'descendant' | 'path' | 'dim';
type LayoutDir = 'DOWN' | 'LEFT';

interface UlamaNodeData extends Record<string, unknown> {
  record: SanadNodeRecord;
  teacherCount: number;
  studentCount: number;
  role: HighlightRole;
  layoutDir: LayoutDir;
}

const NODE_W = 276;
const NODE_H = 148;
const elkInstance = new ELK();

function getInitials(name: string): string {
  const cleaned = name
    .replace(/\b(KH\.|Syaikh|Syaikhona|Sayyid|Hadratussyaikh|Ust\.|Imam|Al-|al-|as-|at-|ad-)\b/gi, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'NT';
  if (parts.length === 1) return (parts[0]?.slice(0, 2) ?? 'NT').toUpperCase();
  return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
}

function UlamaSanadNode({ data }: NodeProps<Node<UlamaNodeData>>) {
  const { record, teacherCount, studentCount, role, layoutDir } = data;
  const isVertical = layoutDir === 'DOWN';

  const cardClass =
    role === 'selected'
      ? 'border-gold-400 bg-surface shadow-[0_0_0_3px_rgba(212,176,98,0.45),0_20px_44px_-14px_rgba(12,59,46,0.34)] scale-[1.03]'
      : role === 'path'
        ? 'border-gold-500 bg-surface shadow-[0_0_0_3px_rgba(194,150,66,0.38),0_16px_34px_-12px_rgba(194,150,66,0.28)]'
        : role === 'ancestor'
          ? 'border-gold-500/90 bg-surface shadow-[0_0_0_2px_rgba(194,150,66,0.25),0_10px_28px_-12px_rgba(0,0,0,0.18)]'
          : role === 'descendant'
            ? 'border-emerald-600/90 bg-surface shadow-[0_0_0_2px_rgba(16,120,88,0.24),0_10px_28px_-12px_rgba(0,0,0,0.18)]'
            : role === 'dim'
              ? 'border-line bg-surface/65 opacity-30'
              : record.isHaramain
                ? 'border-gold-400/70 bg-surface shadow-[0_12px_30px_-14px_rgba(194,150,66,0.26)] hover:border-gold-400 hover:shadow-[0_16px_36px_-12px_rgba(194,150,66,0.34)]'
                : 'border-line bg-surface shadow-[0_10px_26px_-14px_rgba(12,59,46,0.18)] hover:border-brand hover:shadow-[0_14px_34px_-12px_rgba(12,59,46,0.24)]';

  const topAccent = record.isHaramain
    ? 'from-gold-500 via-gold-300 to-gold-500'
    : 'from-emerald-800 via-emerald-600 to-gold-400';

  return (
    <div
      className={`group relative w-[276px] cursor-pointer overflow-hidden rounded-2xl border text-left transition-all duration-300 ${cardClass}`}
    >
      {/* Top ornamental accent bar */}
      <div className={`h-1 w-full bg-gradient-to-r ${topAccent}`} />

      <Handle
        type="target"
        position={isVertical ? Position.Top : Position.Right}
        className="!h-2.5 !w-2.5 !border-2 !border-surface !bg-gold-500"
      />

      <div className="p-3.5">
        <div className="flex items-start gap-3">
          {/* Portrait / Calligraphic Medallion Avatar */}
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 font-serif text-sm font-bold shadow-xs ${
              record.isHaramain
                ? 'border-gold-400 bg-gradient-to-br from-[#fcf4de] to-[#eed9a3] text-[#6d4f16]'
                : 'border-emerald-700/40 bg-gradient-to-br from-emerald-900 to-emerald-700 text-gold-200'
            }`}
          >
            {getInitials(record.fullName)}
          </div>

          <div className="min-w-0 flex-1">
            <div className="mb-1 flex items-center justify-between gap-1.5">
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
                <span className="shrink-0 font-mono text-[9.5px] font-semibold text-fg-muted">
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
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2 text-[10.5px] font-medium text-fg-muted">
          <span className="inline-flex items-center gap-1">
            <ArrowUp className="h-3 w-3 text-accent-gold" />
            <strong className="text-fg-secondary">{teacherCount}</strong> guru
          </span>
          <span className="inline-flex items-center gap-1">
            <ArrowDown className="h-3 w-3 text-brand" />
            <strong className="text-fg-secondary">{studentCount}</strong> murid
          </span>
          <span className="inline-flex items-center gap-1">
            <BookOpen className="h-3 w-3" />
            <strong className="text-fg-secondary">{record.worksCount}</strong> karya
          </span>
        </div>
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

async function runElkLayout(
  nodes: SanadNodeRecord[],
  edges: SanadEdgeRecord[],
  direction: LayoutDir,
): Promise<Map<string, { x: number; y: number }>> {
  const graph: ElkNode = {
    id: 'sanad-root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': direction,
      'elk.layered.spacing.nodeNodeBetweenLayers': direction === 'DOWN' ? '115' : '125',
      'elk.spacing.nodeNode': direction === 'DOWN' ? '56' : '46',
      'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
      'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
      'elk.padding': '[top=60,left=60,bottom=60,right=60]',
    },
    children: nodes.map((n) => ({
      id: n.id,
      width: NODE_W,
      height: NODE_H,
    })),
    edges: edges.map((e) => ({
      id: e.id,
      sources: [e.teacherId],
      targets: [e.studentId],
    })),
  };

  const laidOut = await elkInstance.layout(graph);
  const positions = new Map<string, { x: number; y: number }>();
  for (const child of laidOut.children ?? []) {
    positions.set(child.id, { x: child.x ?? 0, y: child.y ?? 0 });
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
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);

  const [selectedField, setSelectedField] = useState<string>('ALL');
  const [layoutDir, setLayoutDir] = useState<LayoutDir>('DOWN');
  const [showMiniMap, setShowMiniMap] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [pathMode, setPathMode] = useState(false);
  const [pathStartId, setPathStartId] = useState<string>('');
  const [pathEndId, setPathEndId] = useState<string>('');
  const [exporting, setExporting] = useState(false);
  const [positions, setPositions] = useState<Map<string, { x: number; y: number }>>(new Map());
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

  // Run ELK Layered Layout Engine (superior crossing minimization for multi-guru DAGs!)
  useEffect(() => {
    let cancelled = false;
    void runElkLayout(activeNodes, filteredEdges, layoutDir).then((nextPositions) => {
      if (cancelled) return;
      setPositions(nextPositions);
      window.setTimeout(() => {
        void fitView({ padding: 0.22, duration: 480 });
      }, 60);
    });
    return () => {
      cancelled = true;
    };
  }, [activeNodes, filteredEdges, fitView, layoutDir]);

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
    if (positions.size === 0) return [];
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
        ? '#c29642'
        : isAncestorEdge
          ? '#c29642'
          : isDescEdge
            ? '#0c7c59'
            : hasFocus
              ? isDark
                ? '#2d453b'
                : '#d8d2c3'
              : isDark
                ? '#4c7565'
                : '#96a39c';

      const active = isPathEdge || isAncestorEdge || isDescEdge;

      return {
        id: e.id,
        source: e.teacherId,
        target: e.studentId,
        // Silky cubic Bézier curves (never stiff right-angle elbows!)
        type: 'default',
        label: active || !hasFocus ? e.sanadField : undefined,
        animated: active,
        style: {
          stroke,
          strokeWidth: active ? 2.8 : 1.7,
          opacity: !hasFocus || active ? 1 : 0.25,
        },
        labelStyle: {
          fontSize: 10,
          fontWeight: 700,
          fill: active ? (isDark ? '#f6e9c8' : '#0c3b2e') : 'var(--text-muted)',
        },
        labelBgStyle: {
          fill: 'var(--surface-card)',
          fillOpacity: 0.94,
          stroke: active ? stroke : 'var(--border-subtle)',
          strokeWidth: 0.75,
        },
        labelBgPadding: [8, 3],
        labelBgBorderRadius: 999,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: stroke,
          width: active ? 18 : 14,
          height: active ? 18 : 14,
        },
      };
    });
  }, [filteredEdges, isDark, lineageHighlight, selectedId]);

  const flyToNode = useCallback(
    (id: string) => {
      const pos = positions.get(id);
      if (!pos) return;
      setSelectedId(id);
      void setCenter(pos.x + NODE_W / 2, pos.y + NODE_H / 2, {
        zoom: 1.05,
        duration: 580,
      });
    },
    [positions, setCenter],
  );

  useEffect(() => {
    if (!initialFocusSlug || positions.size === 0) return;
    const found = nodesData.find((n) => n.slug === initialFocusSlug);
    if (!found) return;
    const t = window.setTimeout(() => flyToNode(found.id), 250);
    return () => window.clearTimeout(t);
  }, [flyToNode, initialFocusSlug, nodesData, positions.size]);

  async function handleExportPng(): Promise<void> {
    if (!canvasWrapRef.current) return;
    setExporting(true);
    try {
      const viewportEl = canvasWrapRef.current.querySelector('.react-flow__viewport') as HTMLElement | null;
      const target = viewportEl ?? canvasWrapRef.current;
      const dataUrl = await toPng(target, {
        backgroundColor: isDark ? '#0b1411' : '#faf7f0',
        pixelRatio: 2,
      });
      const a = document.createElement('a');
      a.download = `peta-sanad-nahdlatut-turats-${new Date().toISOString().slice(0, 10)}.png`;
      a.href = dataUrl;
      a.click();
      toast.success('Gambar silsilah sanad berhasil diunduh (PNG).');
    } catch {
      toast.error('Gagal mengekspor gambar silsilah.');
    } finally {
      setExporting(false);
    }
  }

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
      .map((e) => ({ edge: e, node: nodesData.find((n) => n.id === e.teacherId) }))
      .filter((x): x is { edge: SanadEdgeRecord; node: SanadNodeRecord } => Boolean(x.node));
  }, [filteredEdges, nodesData, selectedRecord]);

  const selectedStudents = useMemo(() => {
    if (!selectedRecord) return [];
    return filteredEdges
      .filter((e) => e.teacherId === selectedRecord.id)
      .map((e) => ({ edge: e, node: nodesData.find((n) => n.id === e.studentId) }))
      .filter((x): x is { edge: SanadEdgeRecord; node: SanadNodeRecord } => Boolean(x.node));
  }, [filteredEdges, nodesData, selectedRecord]);

  return (
    <div
      className="fixed inset-0 z-40 h-dvh w-screen overflow-hidden text-fg"
      style={{
        background: isDark
          ? 'radial-gradient(ellipse at 50% 0%, #10241c 0%, #09120f 70%)'
          : 'radial-gradient(ellipse at 50% 0%, #fffdf8 0%, var(--surface-canvas) 72%)',
      }}
    >
      {/* Full-Viewport Infinite ELK + React Flow Canvas */}
      <div
        ref={canvasWrapRef}
        style={{ colorScheme: isDark ? 'dark' : 'light' }}
        className="h-full w-full"
      >
        <ReactFlow
          nodes={flowNodes}
          edges={flowEdges}
          nodeTypes={NODE_TYPES}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          minZoom={0.22}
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
          <Background
            variant={BackgroundVariant.Dots}
            gap={26}
            size={1.25}
            color={isDark ? 'rgba(212,176,98,0.16)' : 'rgba(12,59,46,0.11)'}
          />
          <Controls
            showInteractive={false}
            position="bottom-left"
            className="!bottom-20 !left-4 sm:!bottom-5"
          />
          {showMiniMap ? (
            <MiniMap
              pannable
              zoomable
              position="bottom-right"
              nodeColor={(n) => {
                const d = n.data as UlamaNodeData;
                if (d.role === 'selected' || d.role === 'path' || d.role === 'ancestor') return '#c29642';
                if (d.role === 'descendant') return '#0c7c59';
                return d.record.isHaramain ? '#d4b062' : '#4d927b';
              }}
              className="!bottom-20 !right-4 !overflow-hidden !rounded-xl !border !border-line !shadow-xl sm:!bottom-5"
            />
          ) : null}
        </ReactFlow>
      </div>

      {/* FLOATING TOP-LEFT PILL: Back + Title + Quick Search */}
      <div className="fixed top-[max(14px,env(safe-area-inset-top))] left-3 z-30 flex max-w-[calc(100vw-150px)] items-center gap-2 rounded-full border border-line bg-surface/92 px-2.5 py-1.5 shadow-lg backdrop-blur-md sm:left-4 sm:gap-3 sm:px-3">
        <Link
          href="/"
          aria-label="Kembali ke Beranda"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-soft text-fg transition hover:border-brand hover:text-brand"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>

        <div className="min-w-0 pr-1">
          <h1 className="font-serif truncate text-sm font-semibold leading-none text-fg sm:text-[15px]">
            Peta Sanad Nusantara
          </h1>
          <p className="mt-0.5 truncate text-[10px] text-fg-muted">
            {activeNodes.length} tokoh · {filteredEdges.length} rantai
            {source === 'fallback' ? ' · kurasi awal' : ''}
          </p>
        </div>

        <div className="relative hidden md:block">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-fg-muted" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari ulama..."
            className="h-8 w-44 rounded-full border border-line bg-surface-soft pr-3 pl-8 text-xs text-fg outline-none focus:border-brand lg:w-52"
          />
          {searchMatches.length > 0 ? (
            <ul className="absolute right-0 left-0 z-50 mt-2 overflow-hidden rounded-2xl border border-line bg-surface p-1 shadow-2xl">
              {searchMatches.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      flyToNode(m.id);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition hover:bg-surface-elevated"
                  >
                    <span className="truncate font-medium text-fg">{m.fullName}</span>
                    <span className="shrink-0 text-[10px] text-fg-muted">{m.regionLabel}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      {/* FLOATING TOP-RIGHT PILL: Font + Theme + Switch to Peta Ulama */}
      <div className="fixed top-[max(14px,env(safe-area-inset-top))] right-3 z-30 flex items-center gap-1.5 rounded-full border border-line bg-surface/92 p-1.5 shadow-lg backdrop-blur-md sm:right-4">
        <AppearanceControl className="h-8 w-8 rounded-full border-transparent bg-surface-soft" />
        <ThemeToggle className="h-8 w-8 rounded-full border-transparent bg-surface-soft" />
        <Link
          href="/peta-ulama"
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand px-3 text-xs font-semibold text-brand-fg transition hover:bg-brand-hover"
        >
          <Compass className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Peta Ulama</span>
        </Link>
      </div>

      {/* Optional Floating Pathfinder Bar */}
      {pathMode ? (
        <div className="fixed top-18 left-1/2 z-30 flex w-[min(640px,calc(100vw-24px))] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl border border-gold-400/60 bg-surface/95 px-4 py-2.5 text-xs shadow-2xl backdrop-blur-md">
          <Sparkles className="h-3.5 w-3.5 text-accent-gold" />
          <select
            value={pathStartId}
            onChange={(e) => setPathStartId(e.target.value)}
            className="h-8 max-w-[180px] rounded-lg border border-line bg-surface-soft px-2.5 text-xs text-fg"
          >
            <option value="">Ulama A…</option>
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
            className="h-8 max-w-[180px] rounded-lg border border-line bg-surface-soft px-2.5 text-xs text-fg"
          >
            <option value="">Ulama B…</option>
            {activeNodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.fullName}
              </option>
            ))}
          </select>
          {pathStartId && pathEndId && lineageHighlight.notFound ? (
            <span className="font-semibold text-rose-600">Jalur belum terhubung</span>
          ) : null}
          {pathStartId && pathEndId && !lineageHighlight.notFound ? (
            <span className="font-semibold text-brand">
              ✓ {lineageHighlight.pathNodes.size} tokoh terhubung
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => {
              setPathMode(false);
              setPathStartId('');
              setPathEndId('');
            }}
            aria-label="Tutup mode lacak jalur"
            className="ml-1 rounded-full p-1 text-fg-muted hover:bg-surface-elevated hover:text-fg"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {/* FLOATING BOTTOM GLASS DOCK */}
      <div className="fixed bottom-[max(14px,env(safe-area-inset-bottom))] left-1/2 z-30 flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-1.5 overflow-x-auto rounded-full border border-line bg-surface/94 px-2 py-1.5 shadow-2xl backdrop-blur-md">
        <select
          value={selectedField}
          onChange={(e) => setSelectedField(e.target.value)}
          aria-label="Filter bidang sanad"
          className="h-8 shrink-0 rounded-full border border-line bg-surface-soft px-3 text-xs font-medium text-fg outline-none focus:border-brand"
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
          onClick={() => setLayoutDir((d) => (d === 'DOWN' ? 'LEFT' : 'DOWN'))}
          title="Ubah orientasi silsilah"
          className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface-soft px-3 text-xs font-semibold text-fg transition hover:border-line-strong"
        >
          {layoutDir === 'DOWN' ? (
            <>
              <ArrowDown className="h-3.5 w-3.5 text-brand" />
              <span className="hidden sm:inline">Vertikal</span>
            </>
          ) : (
            <>
              <ArrowLeft className="h-3.5 w-3.5 text-accent-gold" />
              <span className="hidden sm:inline">RTL</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setPathMode((v) => !v);
            setSelectedId(null);
          }}
          className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition ${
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
          title="Tampilkan / sembunyikan MiniMap"
          className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition ${
            showMiniMap
              ? 'border-brand bg-brand-soft text-brand'
              : 'border-line bg-surface-soft text-fg-secondary hover:text-fg'
          }`}
        >
          <MapIcon className="h-3.5 w-3.5" />
          <span className="hidden md:inline">MiniMap</span>
        </button>

        <button
          type="button"
          onClick={() => void fitView({ padding: 0.2, duration: 480 })}
          title="Sesuaikan seluruh silsilah ke layar"
          aria-label="Sesuaikan tampilan"
          className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-surface-soft text-fg transition hover:border-line-strong"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          disabled={exporting}
          onClick={() => void handleExportPng()}
          title="Unduh gambar silsilah sanad (PNG)"
          className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface-soft px-3 text-xs font-semibold text-fg transition hover:border-brand hover:text-brand disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{exporting ? 'Mengekspor…' : 'PNG'}</span>
        </button>
      </div>

      {/* RIGHT SLIDE-OVER DOSSIER DRAWER */}
      {selectedRecord ? (
        <aside className="fixed inset-y-0 right-0 z-40 flex w-[min(380px,92vw)] flex-col border-l border-line bg-surface/97 shadow-2xl backdrop-blur-lg">
          <div className="flex items-start justify-between gap-2 border-b border-line p-5">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1 text-[10px] font-bold tracking-wider text-accent-gold uppercase">
                <GitBranch className="h-3 w-3" />
                Simpul Sanad Terpilih
              </p>
              <h2 className="font-serif mt-1 text-xl font-semibold leading-snug text-fg">
                {selectedRecord.fullName}
              </h2>
              {selectedRecord.arabicName ? (
                <p lang="ar" dir="rtl" className="font-arab text-[16px] text-fg-muted">
                  {selectedRecord.arabicName}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              aria-label="Tutup dossier ulama"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-soft text-fg hover:bg-surface-elevated"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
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
                <p className="text-[11px] text-fg-muted">Simpul puncak pada filter ini.</p>
              ) : (
                <div className="space-y-2">
                  {selectedTeachers.map(({ edge, node }) => (
                    <button
                      key={edge.id}
                      type="button"
                      onClick={() => flyToNode(node.id)}
                      className="flex w-full cursor-pointer items-start justify-between gap-2 rounded-xl border border-gold-400/40 bg-surface-soft p-3 text-left transition hover:border-gold-400"
                    >
                      <div>
                        <p className="font-semibold text-fg">{node.fullName}</p>
                        <p className="mt-0.5 text-[10.5px] text-fg-muted">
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
                <div className="space-y-2">
                  {selectedStudents.map(({ edge, node }) => (
                    <button
                      key={edge.id}
                      type="button"
                      onClick={() => flyToNode(node.id)}
                      className="flex w-full cursor-pointer items-start justify-between gap-2 rounded-xl border border-emerald-700/25 bg-surface-soft p-3 text-left transition hover:border-brand"
                    >
                      <div>
                        <p className="font-semibold text-fg">{node.fullName}</p>
                        <p className="mt-0.5 text-[10.5px] text-fg-muted">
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

          <div className="flex items-center gap-2 border-t border-line p-4">
            <Link
              href={`/ulama/${selectedRecord.slug}`}
              className="inline-flex h-10 flex-1 items-center justify-center rounded-full bg-brand text-xs font-semibold text-brand-fg transition hover:bg-brand-hover"
            >
              Buka Biografi Lengkap →
            </Link>
            <Link
              href="/peta-ulama"
              className="inline-flex h-10 items-center justify-center rounded-full border border-line bg-surface-soft px-4 text-xs font-semibold text-fg transition hover:border-line-strong"
            >
              Peta
            </Link>
          </div>
        </aside>
      ) : null}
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
