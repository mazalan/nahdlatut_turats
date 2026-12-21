'use client';

import { useState, useTransition } from 'react';
import {
  BookMarked,
  BookOpen,
  CheckCircle2,
  Database,
  Eye,
  FileDiff,
  Loader2,
  Plus,
  Save,
  ScrollText,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { diffWords } from 'diff';
import { toast } from 'sonner';
import {
  saveDigitizationCodicologyAction,
  syncCodicologyToInventoryAction,
} from '@/app/admin/digitize/actions';
import { Button } from '@/components/ui/Button';
import type { ApparatusNote, CodicologyMetadata } from '@/db/schema';
import type { DigitizationProjectSummary } from '@/lib/dal/digitization';
import { MAKTABAH_CATEGORIES } from '@/lib/maktabah/categories';
import type { TahqiqCorpusScope, TahqiqSourceMatch } from '@/lib/maktabah/mcp-client';

export type ScholarDrawerTab = 'ai' | 'apparatus' | 'codicology' | 'diff';

interface TahqiqScholarDrawerProps {
  activeTab: ScholarDrawerTab;
  onChangeTab: (tab: ScholarDrawerTab) => void;
  onClose: () => void;
  project: DigitizationProjectSummary;
  pageId: string | null;
  selectedText: string;
  pageText: string;
  rawOcrSnapshot: string;
  apparatusNotes: ApparatusNote[];
  onChangeApparatus: (next: ApparatusNote[]) => void;
  onInsertIntoEditor: (text: string) => void;
  onProjectCategoryChanged?: (categoryId: string) => void;
}

const APPARATUS_KIND_LABELS: Readonly<Record<ApparatusNote['kind'], string>> = {
  furuq: 'Furuq an-Nusakh',
  takhrij_hadis: 'Takhrij Hadis',
  takhrij_ayat: 'Takhrij Ayat',
  taliq: 'Ta’liq / Syarah',
  tarjamah: 'Tarjamah Tokoh',
  lughah: 'Lughah / Istilah',
};

export function TahqiqScholarDrawer({
  activeTab,
  onChangeTab,
  onClose,
  project,
  pageId,
  selectedText,
  pageText,
  rawOcrSnapshot,
  apparatusNotes,
  onChangeApparatus,
  onInsertIntoEditor,
  onProjectCategoryChanged,
}: TahqiqScholarDrawerProps) {
  // Tab 1: Grounded MCP Verify + AI Muhaqqiq
  const [verifyQuery, setVerifyQuery] = useState('');
  const [verifyScope, setVerifyScope] = useState<TahqiqCorpusScope>('all');
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifySources, setVerifySources] = useState<TahqiqSourceMatch[]>([]);
  const [verifyMeta, setVerifyMeta] = useState<{
    checked: boolean;
    verified: boolean;
    counts?: { shamela: number; turath: number; local: number };
  }>({ checked: false, verified: false });

  const [aiBusy, setAiBusy] = useState(false);
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState<{
    text: string;
    insertText?: string;
    verified: boolean;
    sources: TahqiqSourceMatch[];
  } | null>(null);

  // Source Inspection Modal (open verbatim Shamela/Turath/Local page!)
  const [inspectingSource, setInspectingSource] = useState<{
    loading: boolean;
    title: string;
    bodyAr: string;
    footnotesAr: string | null;
    citationAr: string;
  } | null>(null);

  // Tab 2: Manual Apparatus Note Builder
  const [newKind, setNewKind] = useState<ApparatusNote['kind']>('taliq');
  const [newAnchor, setNewAnchor] = useState('');
  const [newNoteAr, setNewNoteAr] = useState('');
  const [newCitation, setNewCitation] = useState('');

  // Tab 3: Codicology Sheet
  const [isPending, startTransition] = useTransition();
  const [cod, setCod] = useState<CodicologyMetadata>(project.codicologyJson ?? {});
  const [categoryId, setCategoryId] = useState(project.categoryId);
  const [editionInfo, setEditionInfo] = useState(project.editionInfo ?? '');

  async function runCorpusVerify(customQuery?: string, customScope?: TahqiqCorpusScope): Promise<void> {
    const q = (customQuery ?? verifyQuery).trim() || selectedText.trim();
    if (q.length < 2) {
      toast.info('Blok teks Arab di editor atau ketik kata kunci pencarian dahulu.');
      return;
    }
    setVerifyQuery(q);
    setVerifyBusy(true);
    try {
      const res = await fetch('/api/digitize/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'search',
          query: q,
          scope: customScope ?? verifyScope,
        }),
      });
      const json = (await res.json()) as {
        verified?: boolean;
        sources?: TahqiqSourceMatch[];
        providerCounts?: { shamela: number; turath: number; local: number };
        error?: string;
      };
      if (!res.ok) {
        toast.error(json.error ?? 'Gagal memeriksa korpus Shamela/Turath.');
        return;
      }
      setVerifySources(json.sources ?? []);
      setVerifyMeta({
        checked: true,
        verified: Boolean(json.verified),
        counts: json.providerCounts,
      });
    } catch {
      toast.error('Tidak dapat menghubungi server verifikasi korpus.');
    } finally {
      setVerifyBusy(false);
    }
  }

  async function inspectVerbatimSource(src: TahqiqSourceMatch): Promise<void> {
    setInspectingSource({
      loading: true,
      title: src.bookTitleAr,
      bodyAr: '',
      footnotesAr: null,
      citationAr: src.citationAr,
    });
    try {
      const res = await fetch('/api/digitize/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'open',
          provider: src.provider,
          bookId: src.bookId,
          pageId: src.pageId,
          bookSlug: src.bookSlug,
        }),
      });
      const json = (await res.json()) as {
        page?: { title: string; bodyAr: string; footnotesAr: string | null; citationAr: string };
        error?: string;
      };
      if (!res.ok || !json.page) {
        setInspectingSource(null);
        toast.error(json.error ?? 'Halaman sumber tidak dapat dibuka.');
        return;
      }
      setInspectingSource({
        loading: false,
        title: json.page.title,
        bodyAr: json.page.bodyAr,
        footnotesAr: json.page.footnotesAr,
        citationAr: json.page.citationAr,
      });
    } catch {
      setInspectingSource(null);
      toast.error('Gagal mengambil halaman sumber.');
    }
  }

  async function runCopilot(
    mode:
      | 'takhrij_hadis'
      | 'takhrij_ayat'
      | 'blurry_word'
      | 'tarjamah'
      | 'lughah'
      | 'tasykil'
      | 'translate'
      | 'chat',
  ): Promise<void> {
    setAiBusy(true);
    try {
      const res = await fetch('/api/digitize/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          projectId: project.id,
          pageId: pageId ?? undefined,
          scriptType: project.scriptType,
          selectedText: selectedText.trim() || verifyQuery.trim(),
          pageContext: pageText.slice(0, 6000),
          question: mode === 'chat' ? aiQuestion.trim() : undefined,
        }),
      });
      const json = (await res.json()) as {
        answer?: string;
        insertText?: string;
        verified?: boolean;
        sources?: TahqiqSourceMatch[];
        error?: string;
      };
      if (!res.ok || !json.answer) {
        toast.error(json.error ?? 'Asisten AI Muhaqqiq gagal merespons.');
        return;
      }
      setAiAnswer({
        text: json.answer,
        insertText: json.insertText,
        verified: Boolean(json.verified),
        sources: json.sources ?? [],
      });
      if (json.sources && json.sources.length > 0) {
        setVerifySources(json.sources);
        setVerifyMeta({ checked: true, verified: true });
      }
      if (mode === 'chat') setAiQuestion('');
    } catch {
      toast.error('Gagal menghubungi layanan AI Muhaqqiq.');
    } finally {
      setAiBusy(false);
    }
  }

  function addSourceToApparatus(src: TahqiqSourceMatch): void {
    const kind: ApparatusNote['kind'] =
      verifyScope === 'hadis'
        ? 'takhrij_hadis'
        : verifyScope === 'tafsir'
          ? 'takhrij_ayat'
          : verifyScope === 'tarajim'
            ? 'tarjamah'
            : verifyScope === 'lughah'
              ? 'lughah'
              : 'taliq';

    const note: ApparatusNote = {
      id: `app-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind,
      anchorText: (selectedText.trim() || verifyQuery.trim()).slice(0, 120),
      noteAr: `انظر: ${src.citationAr}${src.authorNameAr ? ` (${src.authorNameAr})` : ''}`,
      sourceProvider: src.provider,
      sourceCitation: src.citationAr,
      sourceBookId: src.bookId,
      sourcePageId: src.pageId,
      verified: true,
    };
    onChangeApparatus([...apparatusNotes, note]);
    toast.success('Sitasi terverifikasi ditambahkan ke Apparatus Criticus.');
  }

  function handleAddManualApparatus(): void {
    if (!newNoteAr.trim()) {
      toast.info('Isi teks catatan tahqiq terlebih dahulu.');
      return;
    }
    const note: ApparatusNote = {
      id: `app-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: newKind,
      anchorText: (newAnchor.trim() || selectedText.trim()).slice(0, 140),
      noteAr: newNoteAr.trim(),
      sourceProvider: 'manual',
      sourceCitation: newCitation.trim() || undefined,
      verified: Boolean(newCitation.trim()),
    };
    onChangeApparatus([...apparatusNotes, note]);
    setNewAnchor('');
    setNewNoteAr('');
    setNewCitation('');
    toast.success('Catatan tahqiq ditambahkan (jangan lupa simpan halaman).');
  }

  function handleSaveCodicology(): void {
    startTransition(async () => {
      const res = await saveDigitizationCodicologyAction({
        projectId: project.id,
        categoryId,
        editionInfo: editionInfo.trim() || null,
        codicology: cod,
      });
      if (res.ok) {
        toast.success(res.message);
        onProjectCategoryChanged?.(categoryId);
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleSyncInventory(): void {
    startTransition(async () => {
      const res = await syncCodicologyToInventoryAction(project.id);
      if (res.ok) toast.success(res.message);
      else toast.error(res.message);
    });
  }

  const diffParts = activeTab === 'diff' ? diffWords(rawOcrSnapshot || '', pageText || '') : [];
  const similarityPct = (() => {
    if (!rawOcrSnapshot) return 100;
    let unchanged = 0;
    let total = 0;
    for (const part of diffParts) {
      total += part.value.length;
      if (!part.added && !part.removed) unchanged += part.value.length;
    }
    return total > 0 ? Math.round((unchanged / total) * 100) : 100;
  })();

  return (
    <aside className="flex h-full w-[min(420px,94vw)] shrink-0 flex-col border-l border-line bg-surface text-fg shadow-xl">
      {/* Drawer Tabs Header */}
      <div className="flex items-center justify-between gap-1 border-b border-line bg-surface-soft px-2 py-1.5">
        <div className="flex items-center gap-0.5 overflow-x-auto">
          {(
            [
              { id: 'ai', label: 'AI & MCP', icon: Sparkles },
              { id: 'apparatus', label: `Apparatus (${apparatusNotes.length})`, icon: BookMarked },
              { id: 'codicology', label: 'Kodikologi', icon: ScrollText },
              { id: 'diff', label: 'Diff', icon: FileDiff },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeTab(t.id)}
                className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold transition ${
                  active
                    ? 'bg-brand text-brand-fg shadow-xs'
                    : 'text-fg-secondary hover:bg-surface-elevated hover:text-fg'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup panel ilmuwan"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-elevated hover:text-fg"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* TAB 1: GROUNDED MCP SHAMELA/TURATH + AI MUHAQQIQ */}
      {activeTab === 'ai' ? (
        <div className="flex-1 space-y-4 overflow-y-auto p-3.5 text-xs">
          {selectedText.trim() ? (
            <div className="rounded-xl border border-gold-400/45 bg-accent-gold-soft/45 p-2.5">
              <p className="text-[10px] font-bold tracking-wider text-accent-gold uppercase">
                Teks Disorot di Editor
              </p>
              <p lang="ar" dir="rtl" className="font-arab mt-1 line-clamp-2 text-[15px] text-fg">
                {selectedText.trim()}
              </p>
            </div>
          ) : null}

          {/* 1-Click Grounded Muhaqqiq Actions */}
          <div>
            <p className="mb-1.5 text-[10.5px] font-bold tracking-wider text-fg-muted uppercase">
              Aksi Tahqiq Berbasis Bukti (AI + Shamela &amp; Turath)
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { mode: 'takhrij_hadis', label: 'Takhrij Hadis' },
                  { mode: 'takhrij_ayat', label: 'Takhrij Ayat' },
                  { mode: 'blurry_word', label: 'Cek Kata Buram' },
                  { mode: 'tarjamah', label: 'Tarjamah Tokoh' },
                  { mode: 'lughah', label: 'Syarah Istilah' },
                  { mode: 'tasykil', label: 'Tasykil Aman' },
                  { mode: 'translate', label: 'Terjemah Cepat' },
                ] as const
              ).map((act) => (
                <button
                  key={act.mode}
                  type="button"
                  disabled={aiBusy}
                  onClick={() => void runCopilot(act.mode)}
                  className="inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-xl border border-line bg-surface-soft px-2.5 text-[11px] font-semibold text-fg transition hover:border-brand hover:bg-brand-soft hover:text-brand disabled:opacity-50"
                >
                  <Sparkles className="h-3 w-3 text-accent-gold" />
                  {act.label}
                </button>
              ))}
            </div>
          </div>

          {/* Direct Shamela + Turath + Local Corpus Verification Search */}
          <div className="space-y-2 rounded-2xl border border-line bg-surface-soft p-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-brand">
                <Database className="h-3.5 w-3.5" />
                Verifikasi Korpus Shamela · Turath · Lokal
              </span>
            </div>
            <div className="flex gap-1.5">
              <input
                type="search"
                dir="rtl"
                lang="ar"
                value={verifyQuery}
                onChange={(e) => setVerifyQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void runCorpusVerify();
                }}
                placeholder="Ketik potongan teks Arab / hadis / nama tokoh..."
                className="font-arab h-9 flex-1 rounded-xl border border-line bg-surface px-3 text-sm text-fg outline-none focus:border-brand"
              />
              <button
                type="button"
                disabled={verifyBusy}
                onClick={() => void runCorpusVerify()}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-brand px-3 text-xs font-semibold text-brand-fg hover:bg-brand-hover disabled:opacity-50"
              >
                {verifyBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
                Cek
              </button>
            </div>
            <div className="flex flex-wrap gap-1">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'hadis', label: 'Hadis' },
                  { id: 'tafsir', label: 'Tafsir' },
                  { id: 'fikih', label: 'Fikih' },
                  { id: 'tarajim', label: 'Tarajim' },
                  { id: 'lughah', label: 'Lughah' },
                ] as const
              ).map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setVerifyScope(sc.id)}
                  className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition ${
                    verifyScope === sc.id
                      ? 'bg-brand text-brand-fg'
                      : 'bg-surface text-fg-muted hover:text-fg'
                  }`}
                >
                  {sc.label}
                </button>
              ))}
            </div>
          </div>

          {/* Grounded AI Response Box */}
          {aiBusy ? (
            <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface-soft p-4 text-xs text-fg-muted">
              <Loader2 className="h-4 w-4 animate-spin text-brand" />
              Mencari bukti di Shamela &amp; Turath lalu menganalisis dengan AI Muhaqqiq…
            </div>
          ) : aiAnswer ? (
            <div className="space-y-2.5 rounded-2xl border border-brand/30 bg-brand-soft/35 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-brand">
                  {aiAnswer.verified ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                      Didukung Bukti Korpus Nyata
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                      Belum Terverifikasi di Korpus — Cek Manual
                    </>
                  )}
                </span>
                {aiAnswer.insertText ? (
                  <button
                    type="button"
                    onClick={() => onInsertIntoEditor(aiAnswer.insertText!)}
                    className="rounded-full bg-brand px-2.5 py-0.5 text-[10px] font-semibold text-brand-fg hover:bg-brand-hover"
                  >
                    Sisipkan ke Editor
                  </button>
                ) : null}
              </div>
              <div className="whitespace-pre-line text-xs leading-relaxed text-fg">
                {aiAnswer.text}
              </div>
            </div>
          ) : null}

          {/* Verified MCP Source Hits */}
          {verifyMeta.checked ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[10.5px] font-bold text-fg-muted uppercase">
                <span>Sumber Terverifikasi ({verifySources.length})</span>
                {verifyMeta.counts ? (
                  <span className="font-mono text-[10px]">
                    S:{verifyMeta.counts.shamela} · T:{verifyMeta.counts.turath} · L:{verifyMeta.counts.local}
                  </span>
                ) : null}
              </div>

              {verifySources.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line p-3 text-center text-[11px] text-fg-muted">
                  Belum ditemukan kecocokan verbatim di Shamela/Turath/Lokal. Coba perpendek kueri
                  menjadi 2–4 kata Arab tanpa harakat.
                </div>
              ) : (
                <div className="space-y-2">
                  {verifySources.map((src, idx) => (
                    <div
                      key={`${src.provider}-${idx}`}
                      className="rounded-xl border border-line bg-surface-soft p-3 transition hover:border-gold-400"
                    >
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[9.5px] font-bold text-emerald-700 uppercase dark:text-emerald-300">
                          <CheckCircle2 className="h-2.5 w-2.5" />
                          {src.provider}
                        </span>
                        <span lang="ar" dir="rtl" className="font-arab truncate text-xs font-bold text-fg">
                          {src.citationAr}
                        </span>
                      </div>
                      <p lang="ar" dir="rtl" className="font-arab line-clamp-3 text-[13.5px] leading-relaxed text-fg-secondary">
                        {src.snippetAr}
                      </p>
                      <div className="mt-2 flex items-center gap-1.5 border-t border-line pt-2">
                        <button
                          type="button"
                          onClick={() => void inspectVerbatimSource(src)}
                          className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface px-2 text-[10.5px] font-semibold text-fg hover:border-brand hover:text-brand"
                        >
                          <Eye className="h-3 w-3" />
                          Intip Halaman
                        </button>
                        <button
                          type="button"
                          onClick={() => addSourceToApparatus(src)}
                          className="ml-auto inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg bg-brand px-2.5 text-[10.5px] font-semibold text-brand-fg hover:bg-brand-hover"
                        >
                          <Plus className="h-3 w-3" />
                          Apparatus
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}

          {/* Grounded Muhaqqiq Chat Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!aiQuestion.trim()) return;
              void runCopilot('chat');
            }}
            className="flex items-center gap-1.5 border-t border-line pt-3"
          >
            <input
              type="text"
              value={aiQuestion}
              onChange={(e) => setAiQuestion(e.target.value)}
              placeholder="Tanya Muhaqqiq AI (i'rab, istilah, rujukan)..."
              className="h-9 flex-1 rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand"
            />
            <button
              type="submit"
              disabled={aiBusy || !aiQuestion.trim()}
              aria-label="Kirim pertanyaan"
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-brand text-brand-fg hover:bg-brand-hover disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      ) : null}

      {/* TAB 2: APPARATUS CRITICUS */}
      {activeTab === 'apparatus' ? (
        <div className="flex-1 space-y-4 overflow-y-auto p-3.5 text-xs">
          <div className="space-y-2.5 rounded-2xl border border-line bg-surface-soft p-3">
            <p className="text-[11px] font-bold text-fg">Tambah Catatan Tahqiq (Hasyiyah)</p>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newKind}
                onChange={(e) => setNewKind(e.target.value as ApparatusNote['kind'])}
                className="h-9 rounded-lg border border-line bg-surface px-2 text-xs text-fg"
              >
                {(Object.keys(APPARATUS_KIND_LABELS) as ApparatusNote['kind'][]).map((k) => (
                  <option key={k} value={k}>
                    {APPARATUS_KIND_LABELS[k]}
                  </option>
                ))}
              </select>
              <input
                type="text"
                dir="rtl"
                value={newAnchor}
                onChange={(e) => setNewAnchor(e.target.value)}
                placeholder="Kata rujukan (opsional)"
                className="font-arab h-9 rounded-lg border border-line bg-surface px-2.5 text-sm text-fg"
              />
            </div>
            <textarea
              dir="rtl"
              lang="ar"
              value={newNoteAr}
              onChange={(e) => setNewNoteAr(e.target.value)}
              placeholder="Contoh: في نسخة (ب): ... / أخرجه البخاري..."
              className="font-arab h-20 w-full rounded-lg border border-line bg-surface p-2.5 text-sm text-fg outline-none focus:border-brand"
            />
            <input
              type="text"
              value={newCitation}
              onChange={(e) => setNewCitation(e.target.value)}
              placeholder="Sitasi kitab / jilid / halaman (opsional)"
              className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-xs text-fg"
            />
            <Button type="button" variant="primary" size="sm" onClick={handleAddManualApparatus} className="w-full">
              <Plus className="h-3.5 w-3.5" />
              Tambah ke Daftar Apparatus
            </Button>
          </div>

          <div className="space-y-2">
            {apparatusNotes.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line p-5 text-center text-fg-muted">
                Belum ada catatan Apparatus Criticus untuk halaman ini. Anda dapat menambahkannya
                manual atau 1-klik dari tab <strong>AI &amp; MCP</strong>.
              </p>
            ) : (
              apparatusNotes.map((n, idx) => (
                <div key={n.id} className="rounded-xl border border-line bg-surface-soft p-3">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold text-brand">
                      ({idx + 1}) {APPARATUS_KIND_LABELS[n.kind]}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {n.verified ? (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          {n.sourceProvider ?? 'valid'}
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={() =>
                          onChangeApparatus(apparatusNotes.filter((item) => item.id !== n.id))
                        }
                        aria-label="Hapus catatan"
                        className="rounded p-1 text-fg-muted hover:bg-rose-500/15 hover:text-rose-600"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  {n.anchorText ? (
                    <p lang="ar" dir="rtl" className="font-arab text-xs font-bold text-accent-gold">
                      «{n.anchorText}»
                    </p>
                  ) : null}
                  <p lang="ar" dir="rtl" className="font-arab mt-0.5 text-sm leading-relaxed text-fg">
                    {n.noteAr}
                  </p>
                  {n.sourceCitation ? (
                    <p className="mt-1 text-[10.5px] text-fg-muted">{n.sourceCitation}</p>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      {/* TAB 3: CODICOLOGY SHEET + CATEGORY + INVENTORY SYNC */}
      {activeTab === 'codicology' ? (
        <div className="flex-1 space-y-3 overflow-y-auto p-3.5 text-xs">
          <div className="rounded-xl border border-line bg-surface-soft p-3">
            <label className="mb-1 block font-bold text-fg">Kategori Maktabah (saat terbit)</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-xs text-fg"
            >
              {MAKTABAH_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameId} ({c.nameAr})
                </option>
              ))}
            </select>
            <p className="mt-1 text-[10.5px] text-fg-muted">
              Pilih <strong>Kitab Nusantara</strong> jika ingin naskah ini tampil di halaman khusus{' '}
              <code>/kitab-nusantara</code>.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                { key: 'siglum', label: 'Kode / Siglum', ph: 'NT-MS-042' },
                { key: 'repository', label: 'Koleksi / Pemilik', ph: 'PP. Tebuireng' },
                { key: 'material', label: 'Bahan Kertas', ph: 'Dluwang / Eropa' },
                { key: 'watermark', label: 'Watermark', ph: 'Pro Patria / Bulan Sabit' },
                { key: 'dimensionsCm', label: 'Dimensi (cm)', ph: '21 × 16 cm' },
                { key: 'textBlockCm', label: 'Blok Teks (cm)', ph: '15 × 10 cm' },
                { key: 'linesPerPage', label: 'Baris / Hlm', ph: '17 baris' },
                { key: 'scriptStyle', label: 'Jenis Khat', ph: 'Naskhi Pesantren' },
                { key: 'inkColors', label: 'Warna Tinta', ph: 'Hitam jelaga & merah' },
                { key: 'condition', label: 'Kondisi Fisik', ph: 'Baik / Tinta tembus' },
                { key: 'colophonScribe', label: 'Nama Penyalin', ph: 'Ahmad bin...' },
                { key: 'colophonDate', label: 'Tahun Kolofon', ph: '1312 H / 1894 M' },
              ] as const
            ).map((f) => (
              <label key={f.key} className="block font-semibold text-fg-secondary">
                {f.label}
                <input
                  type="text"
                  value={cod[f.key] ?? ''}
                  onChange={(e) => setCod((prev) => ({ ...prev, [f.key]: e.target.value }))}
                  placeholder={f.ph}
                  className="mt-1 h-8 w-full rounded-lg border border-line bg-surface-soft px-2.5 text-xs font-normal text-fg outline-none focus:border-brand"
                />
              </label>
            ))}
          </div>

          <label className="block font-semibold text-fg-secondary">
            Tempat Penyalinan (Kolofon)
            <input
              type="text"
              value={cod.colophonPlace ?? ''}
              onChange={(e) => setCod((prev) => ({ ...prev, colophonPlace: e.target.value }))}
              placeholder="Contoh: Pesantren Tremas, Pacitan"
              className="mt-1 h-8 w-full rounded-lg border border-line bg-surface-soft px-2.5 text-xs font-normal text-fg"
            />
          </label>

          <label className="block font-semibold text-fg-secondary">
            Keterangan Edisi / Tahqiq
            <input
              type="text"
              value={editionInfo}
              onChange={(e) => setEditionInfo(e.target.value)}
              placeholder="Tahqiq Tim Nahdlatut Turats"
              className="mt-1 h-8 w-full rounded-lg border border-line bg-surface-soft px-2.5 text-xs font-normal text-fg"
            />
          </label>

          <div className="flex flex-col gap-2 pt-2">
            <Button type="button" variant="primary" size="sm" loading={isPending} onClick={handleSaveCodicology}>
              <Save className="h-3.5 w-3.5" />
              Simpan Lembar Kodikologi
            </Button>
            <Button type="button" variant="outline" size="sm" loading={isPending} onClick={handleSyncInventory}>
              <BookOpen className="h-3.5 w-3.5" />
              Sinkronkan ke Inventaris Turats
            </Button>
          </div>
        </div>
      ) : null}

      {/* TAB 4: MUQABALAH / OCR vs TAHQIQ DIFF */}
      {activeTab === 'diff' ? (
        <div className="flex-1 space-y-3 overflow-y-auto p-3.5 text-xs">
          <div className="flex items-center justify-between rounded-xl border border-line bg-surface-soft px-3 py-2.5">
            <div>
              <p className="font-semibold text-fg">Perbandingan OCR Mentah ↔ Tahqiq</p>
              <p className="text-[10.5px] text-fg-muted">Hijau: tambahan tahqiq · Merah: koreksi/dihapus</p>
            </div>
            <span className="rounded-full bg-brand-soft px-2.5 py-1 font-mono text-xs font-bold text-brand">
              {similarityPct}% mirip
            </span>
          </div>

          {!rawOcrSnapshot ? (
            <div className="rounded-xl border border-dashed border-line p-5 text-center text-fg-muted">
              Snapshot OCR mentah akan otomatis tersimpan saat halaman diproses lewat Vision OCR.
            </div>
          ) : (
            <div
              dir="rtl"
              lang="ar"
              className="font-arab whitespace-pre-wrap rounded-2xl border border-line bg-surface-soft p-4 text-[17px] leading-[2.1] text-fg"
            >
              {diffParts.map((part, idx) => (
                <span
                  key={idx}
                  className={
                    part.added
                      ? 'rounded bg-emerald-500/20 px-0.5 text-emerald-900 dark:text-emerald-200'
                      : part.removed
                        ? 'rounded bg-rose-500/20 px-0.5 text-rose-800 line-through dark:text-rose-200'
                        : ''
                  }
                >
                  {part.value}
                </span>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Modal: Inspect Verbatim Shamela / Turath Source Page */}
      {inspectingSource ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => setInspectingSource(null)}
        >
          <div
            className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <div>
                <p className="text-[10px] font-bold tracking-wider text-accent-gold uppercase">
                  Verifikasi Halaman Sumber Asli
                </p>
                <h3 lang="ar" dir="rtl" className="font-arab text-lg font-bold text-fg">
                  {inspectingSource.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectingSource(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line hover:bg-surface-elevated"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              {inspectingSource.loading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-xs text-fg-muted">
                  <Loader2 className="h-4 w-4 animate-spin text-brand" />
                  Mengambil teks verbatim dari server MCP…
                </div>
              ) : (
                <div className="space-y-4">
                  <div
                    lang="ar"
                    dir="rtl"
                    className="font-arab whitespace-pre-wrap text-[19px] leading-[2.1] text-fg"
                  >
                    {inspectingSource.bodyAr}
                  </div>
                  {inspectingSource.footnotesAr ? (
                    <div
                      lang="ar"
                      dir="rtl"
                      className="font-arab border-t border-line pt-3 text-sm leading-relaxed text-fg-muted"
                    >
                      {inspectingSource.footnotesAr}
                    </div>
                  ) : null}
                </div>
              )}
            </div>
            <div className="flex items-center justify-between border-t border-line bg-surface-soft px-5 py-3 text-xs">
              <span className="truncate font-mono text-[11px] text-fg-muted">
                {inspectingSource.citationAr}
              </span>
              <Button type="button" variant="outline" size="sm" onClick={() => setInspectingSource(null)}>
                Tutup
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </aside>
  );
}
