'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  BookMarked,
  BookOpen,
  Check,
  CheckCircle2,
  Columns2,
  Columns3,
  Eye,
  FileText,
  FolderPlus,
  Globe,
  History,
  ImagePlus,
  Languages,
  Layers,
  ListTree,
  Maximize2,
  Minimize2,
  PanelLeft,
  PanelRight,
  Plus,
  Save,
  Settings2,
  Sparkles,
  Star,
  Table2,
  Tag,
  Trash2,
  Users,
  Video,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  deletePostAction,
  quickCreateCategoryAction,
  savePostAction,
} from '@/app/admin/cms/actions';
import {
  ImageCropUploaderModal,
  type SelectedMediaOutput,
} from '@/components/features/media/ImageCropUploaderModal';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { PostFormat, PostReviewMeta } from '@/db/schema';
import type { AdminPostDetail, CategoryOption } from '@/lib/dal/cms';
import type { WacanaCategory } from '@/lib/data/seed-content';
import { slugifyTitle } from '@/lib/validators/cms';
import {
  TiptapEditor,
  type BlockInsertId,
  type EditorOutlineItem,
  type TiptapEditorValue,
  type TiptapStudioHandle,
} from './editor/TiptapEditor';

interface PostEditorClientProps {
  categories: CategoryOption[];
  initialPost?: AdminPostDetail | null;
}

const POST_FORMATS: { id: PostFormat; label: string }[] = [
  { id: 'artikel', label: 'Artikel / Kajian' },
  { id: 'berita', label: 'Berita' },
  { id: 'resensi', label: 'Resensi Kitab' },
  { id: 'kajian_sanad', label: 'Kajian Sanad' },
  { id: 'biografi', label: 'Biografi' },
  { id: 'opini', label: 'Opini' },
  { id: 'galeri', label: 'Galeri' },
];

const QUICK_BLOCKS: {
  group: string;
  items: { id: BlockInsertId; label: string; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  {
    group: 'Tipografi & Struktur',
    items: [
      { id: 'h2', label: 'Heading 2 (Subbab)', icon: ListTree },
      { id: 'h3', label: 'Heading 3', icon: ListTree },
      { id: 'h4', label: 'Heading 4', icon: ListTree },
      { id: 'blockquote', label: 'Kutipan Editorial', icon: FileText },
      { id: 'taskList', label: 'Checklist / Daftar', icon: CheckCircle2 },
    ],
  },
  {
    group: 'Media & Tata Letak',
    items: [
      { id: 'image', label: 'Gambar (Upload & Crop)', icon: ImagePlus },
      { id: 'columns2', label: 'Tata Letak 2 Kolom', icon: Columns2 },
      { id: 'columns3', label: 'Tata Letak 3 Kolom', icon: Columns3 },
      { id: 'table', label: 'Tabel Data 3×3', icon: Table2 },
      { id: 'youtube', label: 'Embed YouTube', icon: Video },
    ],
  },
  {
    group: 'Blok Eksklusif Turats',
    items: [
      { id: 'arabicBlock', label: 'Blok Arab / Pegon RTL', icon: Languages },
      { id: 'calloutTahqiq', label: 'Kotak Tahqiq (Emas)', icon: BookMarked },
      { id: 'calloutInfo', label: 'Kotak Info (Hijau)', icon: Sparkles },
      { id: 'embedKitab', label: 'Kartu Kitab Maktabah', icon: BookOpen },
      { id: 'embedUlama', label: 'Kartu Ulama Nusantara', icon: Users },
      { id: 'footnote', label: 'Catatan Kaki Ilmiah', icon: FileText },
      { id: 'ornamentDivider', label: 'Ornamen Zukhruf (۞)', icon: Sparkles },
    ],
  },
];

const CATEGORY_COLORS = ['#14533b', '#9a6b19', '#1e3a8a', '#7c2d12', '#581c87', '#0f766e'];

export function PostEditorClient({
  categories: initialCategories,
  initialPost,
}: PostEditorClientProps) {
  const router = useRouter();
  const studioRef = useRef<TiptapStudioHandle | null>(null);
  const [isPending, startTransition] = useTransition();

  // Workspace layout controls
  const [leftOpen, setLeftOpen] = useState(false);
  const [leftTab, setLeftTab] = useState<'blocks' | 'outline'>('blocks');
  const [rightOpen, setRightOpen] = useState(true);
  const [rightTab, setRightTab] = useState<'post' | 'seo' | 'revisions'>('post');
  const [splitPreview, setSplitPreview] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [coverModalOpen, setCoverModalOpen] = useState(false);

  // Dynamic categories list + inline quick-create
  const [categoryList, setCategoryList] = useState<CategoryOption[]>(initialCategories);
  const [quickCatOpen, setQuickCatOpen] = useState(false);
  const [quickCatName, setQuickCatName] = useState('');
  const [quickCatParent, setQuickCatParent] = useState('');
  const [quickCatType, setQuickCatType] = useState<WacanaCategory>('artikel');
  const [quickCatColor, setQuickCatColor] = useState('#14533b');
  const [creatingCat, setCreatingCat] = useState(false);

  // Core post fields
  const [title, setTitle] = useState(initialPost?.title ?? '');
  const [slug, setSlug] = useState(initialPost?.slug ?? '');
  const [slugEdited, setSlugEdited] = useState(Boolean(initialPost));
  const [postFormat, setPostFormat] = useState<PostFormat>(initialPost?.postFormat ?? 'artikel');
  const [primaryCategoryId, setPrimaryCategoryId] = useState(
    initialPost?.categoryId ?? initialCategories[0]?.id ?? '',
  );
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>(() => {
    if (initialPost?.categoryIds?.length) return initialPost.categoryIds;
    if (initialPost?.categoryId) return [initialPost.categoryId];
    return initialCategories[0]?.id ? [initialCategories[0].id] : [];
  });
  const [excerpt, setExcerpt] = useState(initialPost?.excerpt ?? '');
  const [coverKey, setCoverKey] = useState(initialPost?.coverKey ?? '');
  const [status, setStatus] = useState<'draft' | 'review' | 'revision' | 'scheduled' | 'published'>(
    initialPost?.status ?? 'draft',
  );
  const [isFeatured, setIsFeatured] = useState(initialPost?.isFeatured ?? false);
  const [scheduledAt, setScheduledAt] = useState(
    initialPost?.scheduledAt ? initialPost.scheduledAt.slice(0, 16) : '',
  );

  // Tags chip input
  const [tags, setTags] = useState<string[]>(initialPost?.tagNames ?? []);
  const [tagDraft, setTagDraft] = useState('');

  // Structured review / format metadata
  const [meta, setMeta] = useState<PostReviewMeta>(initialPost?.meta ?? {});

  // SEO & Revisions
  const [seoTitle, setSeoTitle] = useState(initialPost?.seoTitle ?? '');
  const [seoDescription, setSeoDescription] = useState(initialPost?.seoDescription ?? '');
  const [canonicalUrl, setCanonicalUrl] = useState(initialPost?.canonicalUrl ?? '');
  const [revisionNote, setRevisionNote] = useState('');

  // Editor state + outline + local autosave
  const [body, setBody] = useState<TiptapEditorValue>({
    html: initialPost?.bodyHtml ?? '<p></p>',
    json: initialPost?.bodyJson ?? {},
  });
  const [outline, setOutline] = useState<EditorOutlineItem[]>([]);
  const [autosavedAt, setAutosavedAt] = useState<string | null>(null);

  const autosaveStorageKey = `nt_cms_draft_${initialPost?.id ?? 'new'}`;

  // Autosave to localStorage every 3s after change
  useEffect(() => {
    if (!title && body.html === '<p></p>') return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(
          autosaveStorageKey,
          JSON.stringify({ title, slug, excerpt, coverKey, bodyHtml: body.html, savedAt: Date.now() }),
        );
        setAutosavedAt(
          new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        );
      } catch {
        // Ignore quota errors
      }
    }, 2500);
    return () => clearTimeout(timer);
  }, [title, slug, excerpt, coverKey, body.html, autosaveStorageKey]);

  function handleTitleChange(next: string): void {
    setTitle(next);
    if (!slugEdited) {
      setSlug(slugifyTitle(next));
    }
  }

  function toggleCategory(catId: string): void {
    setSelectedCategoryIds((prev) => {
      if (prev.includes(catId)) {
        if (prev.length === 1) {
          toast.error('Minimal satu kategori harus terpilih.');
          return prev;
        }
        const next = prev.filter((id) => id !== catId);
        if (primaryCategoryId === catId && next[0]) {
          setPrimaryCategoryId(next[0]);
        }
        return next;
      }
      return [...prev, catId];
    });
  }

  function addTagFromDraft(): void {
    const parts = tagDraft
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    setTags((prev) => Array.from(new Set([...prev, ...parts])).slice(0, 20));
    setTagDraft('');
  }

  async function handleQuickCreateCategory(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!quickCatName.trim()) return;
    setCreatingCat(true);
    try {
      const res = await quickCreateCategoryAction({
        name: quickCatName.trim(),
        type: quickCatType,
        parentId: quickCatParent || null,
        color: quickCatColor,
      });
      if (res.ok && res.category) {
        const created = res.category;
        setCategoryList((prev) => [...prev, created]);
        setSelectedCategoryIds((prev) => Array.from(new Set([...prev, created.id])));
        if (!primaryCategoryId) setPrimaryCategoryId(created.id);
        setQuickCatName('');
        setQuickCatParent('');
        setQuickCatOpen(false);
        toast.success(res.message);
      } else {
        toast.error(res.message);
      }
    } finally {
      setCreatingCat(false);
    }
  }

  function handleCoverSelect(media: SelectedMediaOutput): void {
    setCoverKey(media.url);
  }

  const handleOutlineChange = useCallback((items: EditorOutlineItem[]) => {
    setOutline(items);
  }, []);

  function handleSave(targetStatus?: typeof status): void {
    const effectiveStatus = targetStatus ?? status;
    const finalPrimaryCat = primaryCategoryId || selectedCategoryIds[0] || '';
    if (!finalPrimaryCat) {
      toast.error('Pilih minimal satu kategori terlebih dahulu.');
      return;
    }

    startTransition(async () => {
      const res = await savePostAction({
        id: initialPost?.id,
        title,
        slug,
        categoryId: finalPrimaryCat,
        categoryIds: Array.from(new Set([finalPrimaryCat, ...selectedCategoryIds])),
        postFormat,
        meta,
        excerpt,
        bodyHtml: body.html,
        bodyJson: body.json,
        coverKey: coverKey.trim(),
        status: effectiveStatus,
        isFeatured,
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
        seoTitle: seoTitle.trim() || null,
        seoDescription: seoDescription.trim() || null,
        canonicalUrl: canonicalUrl.trim(),
        tagNames: tags,
        revisionNote: revisionNote.trim() || (initialPost ? 'Pembaruan redaksi' : 'Draf awal'),
      });
      if (res.ok) {
        toast.success(res.message);
        setStatus(effectiveStatus);
        setRevisionNote('');
        try {
          localStorage.removeItem(autosaveStorageKey);
        } catch {
          // ignore
        }
        if (!initialPost && res.id) {
          router.push(`/admin/posts/${res.id}`);
        } else {
          router.refresh();
        }
      } else {
        toast.error(res.message);
      }
    });
  }

  function confirmDelete(): void {
    if (!initialPost) return;
    startTransition(async () => {
      const res = await deletePostAction(initialPost.id);
      if (res.ok) {
        toast.success(res.message);
        router.push('/admin/posts');
      } else {
        toast.error(res.message);
      }
      setDeleteOpen(false);
    });
  }

  // Hierarchical category tree ordering
  const organizedCategories = useMemo(() => {
    const roots = categoryList.filter((c) => !c.parentId);
    const byParent = new Map<string, CategoryOption[]>();
    for (const c of categoryList) {
      if (c.parentId) {
        const list = byParent.get(c.parentId) ?? [];
        list.push(c);
        byParent.set(c.parentId, list);
      }
    }
    const ordered: { cat: CategoryOption; depth: number }[] = [];
    for (const r of roots) {
      ordered.push({ cat: r, depth: 0 });
      for (const child of byParent.get(r.id) ?? []) {
        ordered.push({ cat: child, depth: 1 });
      }
    }
    // Include any orphan categories gracefully
    for (const c of categoryList) {
      if (!ordered.some((o) => o.cat.id === c.id)) {
        ordered.push({ cat: c, depth: 0 });
      }
    }
    return ordered;
  }, [categoryList]);

  // Live SEO score calculation
  const seoChecks = useMemo(() => {
    const effTitle = seoTitle.trim() || title.trim();
    const effDesc = seoDescription.trim() || excerpt.trim();
    const hasH2 = outline.some((o) => o.level === 2);
    const hasH1InBody = outline.some((o) => o.level === 1);
    const checks = [
      { ok: effTitle.length >= 25 && effTitle.length <= 65, label: 'Judul SEO ideal (25–65 karakter)' },
      { ok: effDesc.length >= 80 && effDesc.length <= 165, label: 'Meta deskripsi optimal (80–165 karakter)' },
      { ok: Boolean(coverKey), label: 'Gambar headline / OpenGraph tersedia' },
      { ok: hasH2, label: 'Memiliki Heading 2 (otomatis membentuk Daftar Isi)' },
      { ok: !hasH1InBody, label: 'Tidak memakai H1 ganda di dalam badan tulisan' },
    ];
    const score = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);
    return { checks, score, effTitle, effDesc };
  }, [seoTitle, title, seoDescription, excerpt, coverKey, outline]);

  return (
    <div
      className={
        focusMode
          ? 'fixed inset-0 z-50 flex flex-col overflow-hidden bg-bg'
          : 'space-y-4'
      }
    >
      {/* Top WordPress-Pro Studio Bar */}
      <header
        className={`flex flex-wrap items-center justify-between gap-2.5 border border-line bg-surface px-3.5 py-2.5 shadow-xs ${
          focusMode ? 'rounded-none border-x-0 border-t-0' : 'rounded-2xl'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href="/admin/posts"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-soft text-fg-secondary hover:bg-surface-elevated hover:text-fg"
            aria-label="Kembali ke daftar artikel"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          <button
            type="button"
            onClick={() => setLeftOpen((v) => !v)}
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition ${
              leftOpen
                ? 'border-brand bg-brand text-brand-fg'
                : 'border-line bg-surface-soft text-fg-secondary hover:text-fg'
            }`}
            title="Buka/Tutup Panel Blok & Outline"
          >
            <PanelLeft className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Blok &amp; Outline</span>
          </button>

          <div className="hidden min-w-0 sm:block">
            <p className="truncate text-xs font-semibold text-fg">
              {initialPost ? 'Sunting Artikel' : 'Studio Artikel Baru'}
            </p>
            <p className="text-[10.5px] text-fg-muted">
              {autosavedAt ? `Autosave lokal ${autosavedAt}` : 'Tiptap v3 Block Studio'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSplitPreview((v) => !v)}
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition ${
              splitPreview
                ? 'border-accent-gold bg-gold-soft text-[#8a5a10]'
                : 'border-line bg-surface-soft text-fg-secondary hover:text-fg'
            }`}
            title="Pratinjau Langsung Berdampingan"
          >
            <Eye className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Pratinjau</span>
          </button>

          <button
            type="button"
            onClick={() => setFocusMode((v) => !v)}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface-soft px-2.5 text-xs font-semibold text-fg-secondary hover:text-fg"
            title={focusMode ? 'Keluar Mode Fokus' : 'Mode Fokus Layar Penuh'}
          >
            {focusMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span className="hidden xl:inline">{focusMode ? 'Normal' : 'Fokus'}</span>
          </button>

          <button
            type="button"
            onClick={() => setRightOpen((v) => !v)}
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition ${
              rightOpen
                ? 'border-brand bg-brand-soft text-brand'
                : 'border-line bg-surface-soft text-fg-secondary hover:text-fg'
            }`}
            title="Buka/Tutup Pengaturan Postingan & SEO"
          >
            <PanelRight className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Inspector</span>
          </button>

          {initialPost ? (
            <Button
              variant="danger"
              size="sm"
              disabled={isPending}
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          ) : null}

          <Button
            variant="secondary"
            size="sm"
            loading={isPending}
            onClick={() => handleSave('draft')}
          >
            <Save className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Simpan Draf</span>
          </Button>

          <Button
            variant="primary"
            size="sm"
            loading={isPending}
            onClick={() => handleSave('published')}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Publikasikan
          </Button>
        </div>
      </header>

      {/* Calm 2-Column Studio Workspace (Blocks & Outline opens as clean slide-over drawer!) */}
      <div
        className={`grid items-start gap-5 ${
          focusMode ? 'min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8' : ''
        } ${
          rightOpen ? 'lg:grid-cols-[minmax(0,1fr)_310px]' : 'grid-cols-1'
        }`}
      >
        {/* SLIDE-OVER DRAWER: Visual Block Inserter + Document Outline */}
        {leftOpen ? (
          <div
            className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs"
            onClick={() => setLeftOpen(false)}
          >
            <aside
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-y-0 left-0 flex w-[min(310px,88vw)] flex-col border-r border-line bg-surface p-4 shadow-2xl"
            >
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-serif text-lg font-semibold text-fg">Blok &amp; Struktur</h2>
                <button
                  type="button"
                  onClick={() => setLeftOpen(false)}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface-soft text-fg-secondary hover:text-fg"
                  aria-label="Tutup panel blok"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-surface-soft p-1">
                <button
                  type="button"
                  onClick={() => setLeftTab('blocks')}
                  className={`cursor-pointer rounded-lg py-1.5 text-xs font-semibold transition ${
                    leftTab === 'blocks' ? 'bg-surface text-fg shadow-xs' : 'text-fg-muted'
                  }`}
                >
                  + Sisipkan Blok
                </button>
                <button
                  type="button"
                  onClick={() => setLeftTab('outline')}
                  className={`cursor-pointer rounded-lg py-1.5 text-xs font-semibold transition ${
                    leftTab === 'outline' ? 'bg-surface text-fg shadow-xs' : 'text-fg-muted'
                  }`}
                >
                  Outline ({outline.length})
                </button>
              </div>

              {leftTab === 'blocks' ? (
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
                  {QUICK_BLOCKS.map((group) => (
                    <div key={group.group}>
                      <p className="mb-1.5 px-1 text-[10px] font-bold tracking-wider text-fg-muted uppercase">
                        {group.group}
                      </p>
                      <div className="space-y-1">
                        {group.items.map((item) => {
                          const Icon = item.icon;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                studioRef.current?.insertBlock(item.id);
                                setLeftOpen(false);
                              }}
                              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-transparent px-2.5 py-2 text-left text-xs font-medium text-fg-secondary transition hover:border-line hover:bg-surface-soft hover:text-fg"
                            >
                              <Icon className="h-4 w-4 shrink-0 text-accent-gold" />
                              <span className="truncate">{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
                  {outline.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-line p-4 text-center text-xs text-fg-muted">
                      Tambahkan Heading 2 atau 3 agar struktur artikel &amp; Daftar Isi muncul di sini.
                    </p>
                  ) : (
                    outline.map((h, i) => (
                      <button
                        key={`${h.pos}-${i}`}
                        type="button"
                        onClick={() => {
                          studioRef.current?.focusHeadingAt(h.pos);
                          setLeftOpen(false);
                        }}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-left text-xs text-fg-secondary hover:bg-surface-soft hover:text-brand"
                        style={{ paddingLeft: `${(h.level - 1) * 10 + 8}px` }}
                      >
                        <span className="rounded bg-surface-soft px-1.5 py-0.5 font-mono text-[10px] font-bold text-fg-muted">
                          H{h.level}
                        </span>
                        <span className="truncate">{h.text}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </aside>
          </div>
        ) : null}

        {/* CENTER WRITING CANVAS (+ OPTIONAL SPLIT LIVE PREVIEW) */}
        <section
          className={`min-w-0 ${splitPreview ? 'grid gap-5 xl:grid-cols-2' : 'mx-auto w-full max-w-[820px] space-y-4'}`}
        >
          <div className="min-w-0 space-y-4">
            {/* Title, Permalink, Format & Excerpt Card (Generous, Never Clipped!) */}
            <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs sm:p-7">
              {/* Post Format Selector */}
              <div className="mb-4 flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[10.5px] font-bold tracking-wider text-fg-muted uppercase">
                  Format:
                </span>
                {POST_FORMATS.map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setPostFormat(fmt.id)}
                    className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                      postFormat === fmt.id
                        ? 'bg-brand text-brand-fg shadow-xs'
                        : 'border border-line bg-surface-soft text-fg-secondary hover:text-fg'
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>

              <textarea
                rows={2}
                value={title}
                onChange={(e) => {
                  handleTitleChange(e.target.value);
                  e.currentTarget.style.height = 'auto';
                  e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
                }}
                ref={(el) => {
                  if (el) {
                    el.style.height = 'auto';
                    el.style.height = `${el.scrollHeight}px`;
                  }
                }}
                placeholder="Tulis judul artikel, kajian, berita, atau resensi kitab…"
                className="font-serif w-full resize-none overflow-hidden border-none bg-transparent text-[26px] leading-[1.28] font-semibold text-fg outline-none placeholder:text-fg-muted/55 sm:text-[32px]"
              />

              <div className="mt-3 flex flex-wrap items-center gap-2 border-y border-dashed border-line py-2.5 text-xs">
                <span className="font-medium text-fg-muted">Permalink:</span>
                <span className="font-mono text-[11px] text-fg-muted">/wacana/</span>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    setSlugEdited(true);
                    setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'));
                  }}
                  placeholder="slug-otomatis"
                  className="min-w-[160px] flex-1 rounded-lg border border-line bg-surface-soft px-2.5 py-1 font-mono text-xs text-fg outline-none focus:border-brand"
                />
              </div>

              <textarea
                rows={2}
                value={excerpt}
                onChange={(e) => {
                  setExcerpt(e.target.value);
                  e.currentTarget.style.height = 'auto';
                  e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
                }}
                ref={(el) => {
                  if (el) {
                    el.style.height = 'auto';
                    el.style.height = `${el.scrollHeight}px`;
                  }
                }}
                placeholder="Ringkasan pengantar / lead paragraph (tampil di kartu daftar Wacana dan pratinjau Google)…"
                className="mt-3 w-full resize-none overflow-hidden rounded-xl border border-line bg-surface-soft px-3.5 py-2.5 text-sm leading-relaxed text-fg outline-none focus:border-brand"
              />

              {/* Conditional Resensi Kitab Metadata Panel */}
              {postFormat === 'resensi' ? (
                <div className="mt-4 rounded-xl border border-gold-400/70 bg-surface-soft p-4">
                  <div className="mb-3 flex items-center gap-2 text-xs font-bold text-accent-gold uppercase">
                    <Star className="h-3.5 w-3.5 fill-current" />
                    Identitas Kitab Resensi (Otomatis jadi Infobox di Artikel)
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      value={meta.bookTitle ?? ''}
                      onChange={(e) => setMeta((m) => ({ ...m, bookTitle: e.target.value }))}
                      placeholder="Judul Kitab (mis. Kasyifatus Saja)"
                      className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-fg outline-none focus:border-brand"
                    />
                    <input
                      type="text"
                      value={meta.bookAuthor ?? ''}
                      onChange={(e) => setMeta((m) => ({ ...m, bookAuthor: e.target.value }))}
                      placeholder="Nama Pengarang / Muallif"
                      className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-fg outline-none focus:border-brand"
                    />
                    <input
                      type="text"
                      value={meta.publisher ?? ''}
                      onChange={(e) => setMeta((m) => ({ ...m, publisher: e.target.value }))}
                      placeholder="Penerbit / Cetakan (mis. Dar al-Kutub)"
                      className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-fg outline-none focus:border-brand"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={1}
                        max={5}
                        step={0.5}
                        value={meta.rating ?? ''}
                        onChange={(e) =>
                          setMeta((m) => ({
                            ...m,
                            rating: e.target.value ? Number(e.target.value) : undefined,
                          }))
                        }
                        placeholder="Rating (1-5)"
                        className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-fg outline-none focus:border-brand"
                      />
                      <input
                        type="number"
                        min={1}
                        value={meta.pageCount ?? ''}
                        onChange={(e) =>
                          setMeta((m) => ({
                            ...m,
                            pageCount: e.target.value ? Number(e.target.value) : undefined,
                          }))
                        }
                        placeholder="Jml Halaman"
                        className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-fg outline-none focus:border-brand"
                      />
                    </div>
                    <input
                      type="text"
                      value={meta.isbn ?? ''}
                      onChange={(e) => setMeta((m) => ({ ...m, isbn: e.target.value }))}
                      placeholder="ISBN (Opsional)"
                      className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-fg outline-none focus:border-brand"
                    />
                    <input
                      type="text"
                      value={meta.bookSlug ?? ''}
                      onChange={(e) => setMeta((m) => ({ ...m, bookSlug: e.target.value }))}
                      placeholder="Slug Kitab di /kitab/... (mis. kasyifatus-saja)"
                      className="h-9 rounded-lg border border-line bg-surface px-3 font-mono text-xs text-fg outline-none focus:border-brand"
                    />
                  </div>
                </div>
              ) : null}
            </div>

            {/* Tiptap v3 Pro Block Studio */}
            <TiptapEditor
              studioRef={studioRef}
              initialHtml={body.html}
              onChange={setBody}
              onOutlineChange={handleOutlineChange}
            />
          </div>

          {/* Optional Split Live Preview */}
          {splitPreview ? (
            <div className="rounded-2xl border border-line bg-surface p-6 shadow-xs">
              <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-accent-gold uppercase">
                  <Eye className="h-3.5 w-3.5" />
                  Pratinjau Pembaca Langsung
                </span>
                <span className="text-[11px] text-fg-muted">/wacana/{slug || 'pratinjau'}</span>
              </div>
              {coverKey ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={coverKey}
                  alt={title || 'Cover headline'}
                  className="mb-5 h-52 w-full rounded-xl object-cover"
                />
              ) : null}
              <h1 className="font-serif text-2xl font-semibold text-fg">
                {title || 'Judul Artikel Anda'}
              </h1>
              {excerpt ? (
                <p className="mt-2 text-sm leading-relaxed text-fg-secondary">{excerpt}</p>
              ) : null}
              <div
                className="cms-prose mt-5"
                dangerouslySetInnerHTML={{ __html: body.html }}
              />
            </div>
          ) : null}
        </section>

        {/* RIGHT INSPECTOR PANEL: Post Settings, Dynamic Categories, Cover Uploader, SEO, Revisions */}
        {rightOpen ? (
          <aside className="rounded-2xl border border-line bg-surface p-4 shadow-xs lg:sticky lg:top-20">
            <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl bg-surface-soft p-1">
              <button
                type="button"
                onClick={() => setRightTab('post')}
                className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition ${
                  rightTab === 'post' ? 'bg-surface text-fg shadow-xs' : 'text-fg-muted'
                }`}
              >
                <Settings2 className="h-3 w-3" />
                Postingan
              </button>
              <button
                type="button"
                onClick={() => setRightTab('seo')}
                className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition ${
                  rightTab === 'seo' ? 'bg-surface text-fg shadow-xs' : 'text-fg-muted'
                }`}
              >
                <Globe className="h-3 w-3" />
                SEO ({seoChecks.score}%)
              </button>
              <button
                type="button"
                onClick={() => setRightTab('revisions')}
                className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition ${
                  rightTab === 'revisions' ? 'bg-surface text-fg shadow-xs' : 'text-fg-muted'
                }`}
              >
                <History className="h-3 w-3" />
                Revisi
              </button>
            </div>

            {rightTab === 'post' ? (
              <div className="max-h-[72vh] space-y-5 overflow-y-auto pr-1">
                {/* Headline Cover Image Uploader */}
                <div>
                  <label className="mb-1.5 flex items-center justify-between text-xs font-semibold text-fg">
                    <span>Gambar Headline / Cover</span>
                    <span className="text-[10px] font-normal text-fg-muted">Rasio 16:9 WebP</span>
                  </label>
                  {coverKey ? (
                    <div className="group relative overflow-hidden rounded-xl border border-line bg-surface-soft">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={coverKey}
                        alt="Pratinjau gambar headline"
                        className="h-36 w-full object-cover"
                      />
                      <div className="flex items-center justify-between gap-2 border-t border-line bg-surface p-2">
                        <button
                          type="button"
                          onClick={() => setCoverModalOpen(true)}
                          className="cursor-pointer text-[11px] font-semibold text-brand hover:underline"
                        >
                          Ganti / Crop Ulang
                        </button>
                        <button
                          type="button"
                          onClick={() => setCoverKey('')}
                          className="cursor-pointer text-[11px] font-semibold text-danger hover:underline"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCoverModalOpen(true)}
                      className="flex w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-line-strong bg-surface-soft/70 px-4 py-6 text-center transition hover:border-brand hover:bg-brand-soft/30"
                    >
                      <ImagePlus className="h-6 w-6 text-brand" />
                      <span className="mt-2 text-xs font-semibold text-fg">
                        Upload, Crop &amp; Kompresi Headline
                      </span>
                      <span className="mt-0.5 text-[10.5px] text-fg-muted">
                        Atau pilih dari Pustaka Media
                      </span>
                    </button>
                  )}
                </div>

                {/* Status & Scheduling */}
                <div className="space-y-3 border-t border-line pt-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-fg">
                      Status Redaksi
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as typeof status)}
                      className="h-9 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand"
                    >
                      <option value="draft">Draf</option>
                      <option value="review">Menunggu Kurasi</option>
                      <option value="revision">Perlu Revisi</option>
                      <option value="scheduled">Terjadwal</option>
                      <option value="published">Terbit Publik</option>
                    </select>
                  </div>

                  {status === 'scheduled' ? (
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-fg">
                        Jadwal Tayang
                      </label>
                      <input
                        type="datetime-local"
                        value={scheduledAt}
                        onChange={(e) => setScheduledAt(e.target.value)}
                        className="h-9 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand"
                      />
                    </div>
                  ) : null}

                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface-soft px-3 py-2 text-xs font-medium text-fg">
                    <input
                      type="checkbox"
                      checked={isFeatured}
                      onChange={(e) => setIsFeatured(e.target.checked)}
                      className="h-4 w-4 accent-brand"
                    />
                    Tampilkan sebagai Artikel Unggulan
                  </label>
                </div>

                {/* Dynamic Hierarchical Multi-Category Selector + Inline Quick Create */}
                <div className="space-y-2.5 border-t border-line pt-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-fg">
                      <Layers className="h-3.5 w-3.5 text-accent-gold" />
                      Kategori ({selectedCategoryIds.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuickCatOpen((v) => !v)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-brand-soft px-2 py-1 text-[11px] font-semibold text-brand hover:brightness-95"
                    >
                      <FolderPlus className="h-3 w-3" />+ Baru
                    </button>
                  </div>

                  {quickCatOpen ? (
                    <form
                      onSubmit={(e) => void handleQuickCreateCategory(e)}
                      className="space-y-2 rounded-xl border border-brand/40 bg-surface-soft p-3"
                    >
                      <input
                        type="text"
                        required
                        value={quickCatName}
                        onChange={(e) => setQuickCatName(e.target.value)}
                        placeholder="Nama kategori baru (mis. Tasawuf Nusantara)"
                        className="h-8 w-full rounded-lg border border-line bg-surface px-2.5 text-xs text-fg outline-none focus:border-brand"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          value={quickCatParent}
                          onChange={(e) => setQuickCatParent(e.target.value)}
                          className="h-8 rounded-lg border border-line bg-surface px-2 text-[11px] text-fg outline-none"
                        >
                          <option value="">Induk: Tidak ada</option>
                          {categoryList
                            .filter((c) => !c.parentId)
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                        </select>
                        <select
                          value={quickCatType}
                          onChange={(e) => setQuickCatType(e.target.value as WacanaCategory)}
                          className="h-8 rounded-lg border border-line bg-surface px-2 text-[11px] text-fg outline-none"
                        >
                          <option value="artikel">Artikel</option>
                          <option value="berita">Berita</option>
                          <option value="resensi">Resensi</option>
                          <option value="kajian_sanad">Kajian Sanad</option>
                        </select>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex gap-1">
                          {CATEGORY_COLORS.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => setQuickCatColor(hex)}
                              className={`h-5 w-5 cursor-pointer rounded-full border-2 ${
                                quickCatColor === hex ? 'border-fg scale-110' : 'border-transparent'
                              }`}
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                        <Button type="submit" variant="primary" size="sm" loading={creatingCat}>
                          Simpan
                        </Button>
                      </div>
                    </form>
                  ) : null}

                  <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-line bg-surface-soft p-2">
                    {organizedCategories.map(({ cat, depth }) => {
                      const checked = selectedCategoryIds.includes(cat.id);
                      const isPrimary = primaryCategoryId === cat.id;
                      return (
                        <div
                          key={cat.id}
                          style={{ paddingLeft: `${depth * 14 + 6}px` }}
                          className="flex items-center justify-between gap-2 rounded-lg py-1 pr-1.5 hover:bg-surface"
                        >
                          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-xs text-fg">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCategory(cat.id)}
                              className="h-3.5 w-3.5 accent-brand"
                            />
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: cat.color || '#14533b' }}
                            />
                            <span className="truncate">{cat.name}</span>
                          </label>
                          {checked ? (
                            <button
                              type="button"
                              onClick={() => setPrimaryCategoryId(cat.id)}
                              className={`shrink-0 cursor-pointer rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                isPrimary
                                  ? 'bg-brand text-brand-fg'
                                  : 'text-fg-muted hover:bg-surface-elevated hover:text-fg'
                              }`}
                            >
                              {isPrimary ? 'Utama' : 'Jadikan Utama'}
                            </button>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Interactive Tag Chips */}
                <div className="space-y-2 border-t border-line pt-4">
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-fg">
                    <Tag className="h-3.5 w-3.5 text-accent-gold" />
                    Tag &amp; Topik
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={tagDraft}
                      onChange={(e) => setTagDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ',') {
                          e.preventDefault();
                          addTagFromDraft();
                        }
                      }}
                      placeholder="Ketik tag lalu Enter…"
                      className="h-8 flex-1 rounded-lg border border-line bg-surface-soft px-2.5 text-xs text-fg outline-none focus:border-brand"
                    />
                    <button
                      type="button"
                      onClick={addTagFromDraft}
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface-soft text-fg hover:bg-surface-elevated"
                      aria-label="Tambah tag"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {tags.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {tags.map((t) => (
                        <span
                          key={t}
                          className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-soft px-2.5 py-0.5 text-[11px] font-medium text-fg"
                        >
                          #{t}
                          <button
                            type="button"
                            onClick={() => setTags((prev) => prev.filter((item) => item !== t))}
                            className="cursor-pointer text-fg-muted hover:text-danger"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>

                {/* Revision Note */}
                <div className="border-t border-line pt-4">
                  <label className="mb-1 block text-xs font-semibold text-fg">
                    Catatan Revisi Sesi Ini
                  </label>
                  <input
                    type="text"
                    value={revisionNote}
                    onChange={(e) => setRevisionNote(e.target.value)}
                    placeholder="Contoh: Tambah kutipan Kasyifatus Saja & foto"
                    className="h-9 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand"
                  />
                </div>
              </div>
            ) : rightTab === 'seo' ? (
              <div className="max-h-[72vh] space-y-4 overflow-y-auto pr-1">
                {/* Live Google SERP Preview */}
                <div className="rounded-xl border border-line bg-surface-soft p-3.5">
                  <span className="text-[10px] font-bold tracking-wider text-fg-muted uppercase">
                    Pratinjau Google Search (SERP)
                  </span>
                  <p className="mt-1.5 truncate text-[11px] text-brand">
                    https://nahdlatutturats.id/wacana/{slug || 'judul-artikel'}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-sm font-semibold text-fg">
                    {seoChecks.effTitle || 'Judul Artikel — Nahdlatut Turats'}
                  </p>
                  <p className="mt-1 line-clamp-3 text-[11.5px] leading-relaxed text-fg-secondary">
                    {seoChecks.effDesc ||
                      'Tulis ringkasan atau meta deskripsi untuk melihat pratinjau hasil pencarian Google.'}
                  </p>
                </div>

                {/* Live SEO Checklist */}
                <div className="space-y-1.5 rounded-xl border border-line bg-surface-soft p-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-fg">
                    <span>Skor Kesiapan SEO</span>
                    <span className="text-brand">{seoChecks.score}%</span>
                  </div>
                  {seoChecks.checks.map((c) => (
                    <div key={c.label} className="flex items-start gap-2 text-[11px]">
                      {c.ok ? (
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      ) : (
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                      )}
                      <span className={c.ok ? 'text-fg-secondary' : 'text-fg-muted'}>
                        {c.label}
                      </span>
                    </div>
                  ))}
                </div>

                <div>
                  <label className="mb-1 flex justify-between text-xs font-semibold text-fg">
                    <span>SEO Title</span>
                    <span className="text-[10px] text-fg-muted">{seoTitle.length}/65</span>
                  </label>
                  <input
                    type="text"
                    value={seoTitle}
                    onChange={(e) => setSeoTitle(e.target.value)}
                    placeholder="Kosongkan untuk mengikuti judul utama"
                    className="h-9 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand"
                  />
                </div>

                <div>
                  <label className="mb-1 flex justify-between text-xs font-semibold text-fg">
                    <span>Meta Description</span>
                    <span className="text-[10px] text-fg-muted">{seoDescription.length}/165</span>
                  </label>
                  <textarea
                    rows={3}
                    value={seoDescription}
                    onChange={(e) => setSeoDescription(e.target.value)}
                    placeholder="Deskripsi menarik 120–160 karakter untuk mesin pencari…"
                    className="w-full rounded-xl border border-line bg-surface-soft p-3 text-xs text-fg outline-none focus:border-brand"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-fg">
                    Canonical URL (Opsional)
                  </label>
                  <input
                    type="text"
                    value={canonicalUrl}
                    onChange={(e) => setCanonicalUrl(e.target.value)}
                    placeholder="https://nahdlatutturats.id/wacana/..."
                    className="h-9 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand"
                  />
                </div>
              </div>
            ) : (
              <div className="max-h-[72vh] space-y-2.5 overflow-y-auto pr-1">
                {!initialPost || initialPost.revisions.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-line p-5 text-center text-xs text-fg-muted">
                    Riwayat revisi otomatis terekam setiap kali artikel disimpan.
                  </p>
                ) : (
                  initialPost.revisions.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-xl border border-line bg-surface-soft p-3 text-xs"
                    >
                      <p className="font-semibold text-fg">{rev.revisionNote}</p>
                      <p className="mt-1 text-[11px] text-fg-muted">
                        {rev.editorName} ·{' '}
                        {new Date(rev.createdAt).toLocaleString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}
          </aside>
        ) : null}
      </div>

      {/* Cover Image Upload & Crop Modal */}
      <ImageCropUploaderModal
        open={coverModalOpen}
        onOpenChange={setCoverModalOpen}
        title="Pilih atau Upload Gambar Headline (16:9)"
        defaultPreset="headline"
        onSelect={handleCoverSelect}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        tone="danger"
        title="Hapus Artikel Ini?"
        description={`Artikel "${title}" beserta seluruh riwayat revisinya akan dihapus permanen.`}
        confirmLabel="Ya, Hapus Permanen"
        loading={isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
