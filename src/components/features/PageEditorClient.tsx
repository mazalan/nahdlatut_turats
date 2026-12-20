'use client';

import { useState, useTransition } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { Data } from '@puckeditor/core';
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  LayoutGrid,
  Loader2,
  Save,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { deletePageAction, savePageAction } from '@/app/admin/cms/actions';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { PageEditorMode } from '@/db/schema';
import type { AdminPageDetail } from '@/lib/dal/cms';
import { INITIAL_PUCK_DATA, isValidPuckData } from '@/lib/puck/config';
import { isReservedSlug, slugifyTitle } from '@/lib/validators/cms';
import { TiptapEditor, type TiptapEditorValue } from './editor/TiptapEditor';

const PuckPageEditorClient = dynamic(() => import('./PuckPageEditorClient'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[75vh] items-center justify-center rounded-2xl border border-line bg-surface text-xs text-fg-muted">
      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
      Memuat Visual Page Builder (Puck)…
    </div>
  ),
});

interface PageEditorClientProps {
  initialPage?: AdminPageDetail | null;
}

export function PageEditorClient({ initialPage }: PageEditorClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [settingsDrawerOpen, setSettingsDrawerOpen] = useState(false);

  const [title, setTitle] = useState(initialPage?.title ?? '');
  const [slug, setSlug] = useState(initialPage?.slug ?? '');
  const [slugEdited, setSlugEdited] = useState(Boolean(initialPage));
  const [editorMode, setEditorMode] = useState<PageEditorMode>(
    initialPage?.editorMode ?? 'editorial',
  );
  const [status, setStatus] = useState<'draft' | 'published' | 'archived'>(
    initialPage?.status ?? 'draft',
  );
  const [template, setTemplate] = useState<'default' | 'landing' | 'legal'>(
    initialPage?.template ?? 'default',
  );
  const [seoTitle, setSeoTitle] = useState(initialPage?.seoTitle ?? '');
  const [seoDescription, setSeoDescription] = useState(initialPage?.seoDescription ?? '');
  const [canonicalUrl, setCanonicalUrl] = useState(initialPage?.canonicalUrl ?? '');
  const [noIndex, setNoIndex] = useState(initialPage?.noIndex ?? false);
  const [body, setBody] = useState<TiptapEditorValue>({
    html: initialPage?.bodyHtml ?? '<p></p>',
    json: initialPage?.bodyJson ?? {},
  });
  const [puckData, setPuckData] = useState<Data>(
    isValidPuckData(initialPage?.bodyJson) ? initialPage.bodyJson : INITIAL_PUCK_DATA,
  );

  const reservedWarning = slug.length > 0 && isReservedSlug(slug);

  function handleSave(targetStatus?: typeof status, overridePuck?: Data): void {
    const effectiveStatus = targetStatus ?? status;
    const effectiveJson =
      editorMode === 'visual'
        ? ((overridePuck ?? puckData) as unknown as Record<string, unknown>)
        : body.json;

    startTransition(async () => {
      const res = await savePageAction({
        id: initialPage?.id,
        title,
        slug,
        editorMode,
        bodyHtml: body.html || '<p></p>',
        bodyJson: effectiveJson,
        status: effectiveStatus,
        template,
        seoTitle: seoTitle.trim() || null,
        seoDescription: seoDescription.trim() || null,
        canonicalUrl: canonicalUrl.trim(),
        noIndex,
      });
      if (res.ok) {
        toast.success(res.message);
        setStatus(effectiveStatus);
        if (!initialPage && res.id) {
          router.push(`/admin/pages/${res.id}`);
        } else {
          router.refresh();
        }
      } else {
        toast.error(res.message);
      }
    });
  }

  function confirmDelete(): void {
    if (!initialPage) return;
    startTransition(async () => {
      const res = await deletePageAction(initialPage.id);
      if (res.ok) {
        toast.success(res.message);
        router.push('/admin/pages');
      } else {
        toast.error(res.message);
      }
      setDeleteOpen(false);
    });
  }

  const settingsPanelContent = (
    <div className="space-y-4 text-xs">
      <div className="space-y-3 rounded-xl border border-line bg-surface-soft p-4">
        <h3 className="font-bold tracking-wide text-fg uppercase">Identitas &amp; URL</h3>
        <div>
          <label className="mb-1 block font-medium text-fg-secondary">Judul Laman</label>
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugEdited) setSlug(slugifyTitle(e.target.value));
            }}
            placeholder="Tentang Nahdlatut Turats"
            className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-fg outline-none focus:border-brand"
          />
        </div>
        <div>
          <label className="mb-1 block font-medium text-fg-secondary">Slug / URL</label>
          <div className="flex items-center gap-1">
            <span className="rounded bg-surface-elevated px-2 py-1.5 font-mono text-[11px] text-fg-muted">
              /
            </span>
            <input
              type="text"
              value={slug}
              onChange={(e) => {
                setSlugEdited(true);
                setSlug(slugifyTitle(e.target.value));
              }}
              className="h-9 flex-1 rounded-lg border border-line bg-surface px-2.5 font-mono text-[11px] text-fg outline-none focus:border-brand"
            />
          </div>
          {reservedWarning ? (
            <p className="mt-1 text-[11px] font-semibold text-rose-600">
              Slug &ldquo;{slug}&rdquo; dicadangkan sistem.
            </p>
          ) : null}
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-line bg-surface-soft p-4">
        <h3 className="font-bold tracking-wide text-fg uppercase">Pengaturan Laman</h3>
        <div>
          <label className="mb-1 block font-medium text-fg-secondary">Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as typeof status)}
            className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-fg outline-none focus:border-brand"
          >
            <option value="draft">Draf</option>
            <option value="published">Terbit</option>
            <option value="archived">Arsip</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block font-medium text-fg-secondary">Template Tata Letak</label>
          <select
            value={template}
            onChange={(e) => setTemplate(e.target.value as typeof template)}
            className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-fg outline-none focus:border-brand"
          >
            <option value="default">Default Editorial</option>
            <option value="landing">Landing / Profil</option>
            <option value="legal">Dokumen Legal</option>
          </select>
        </div>
        <label className="flex items-center gap-2 pt-1 font-medium text-fg-secondary">
          <input
            type="checkbox"
            checked={noIndex}
            onChange={(e) => setNoIndex(e.target.checked)}
            className="h-4 w-4 accent-brand"
          />
          Sembunyikan dari mesin pencari (noindex)
        </label>
      </div>

      <div className="space-y-3 rounded-xl border border-line bg-surface-soft p-4">
        <h3 className="font-bold tracking-wide text-fg uppercase">Metadata SEO</h3>
        <input
          type="text"
          value={seoTitle}
          onChange={(e) => setSeoTitle(e.target.value)}
          placeholder="SEO Title (opsional)"
          className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-fg outline-none focus:border-brand"
        />
        <textarea
          rows={3}
          value={seoDescription}
          onChange={(e) => setSeoDescription(e.target.value)}
          placeholder="Meta description"
          className="w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-fg outline-none focus:border-brand"
        />
        <input
          type="url"
          value={canonicalUrl}
          onChange={(e) => setCanonicalUrl(e.target.value)}
          placeholder="Canonical URL (opsional)"
          className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-fg outline-none focus:border-brand"
        />
      </div>
    </div>
  );

  // FULL-VIEWPORT STUDIO MODE FOR PUCK VISUAL BUILDER (100% WIDTH — ZERO CRUSHING!)
  if (editorMode === 'visual') {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-surface">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface px-4 shadow-xs">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/admin/pages"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-soft text-fg-secondary hover:text-fg"
              aria-label="Kembali ke daftar laman"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (!slugEdited) setSlug(slugifyTitle(e.target.value));
              }}
              placeholder="Judul Laman Visual…"
              className="h-8 min-w-[140px] max-w-[320px] rounded-lg border border-transparent bg-transparent px-2 font-serif text-base font-semibold text-fg outline-none hover:border-line focus:border-brand focus:bg-surface-soft"
            />
            <span className="hidden rounded-md bg-surface-soft px-2 py-0.5 font-mono text-[11px] text-fg-muted md:inline">
              /{slug || 'slug-laman'}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setEditorMode('editorial')}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface-soft px-2.5 text-xs font-semibold text-fg-secondary hover:text-fg"
              title="Pindah ke Mode Editorial Tiptap"
            >
              <FileText className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Mode Teks</span>
            </button>
            <button
              type="button"
              onClick={() => setSettingsDrawerOpen(true)}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface-soft px-2.5 text-xs font-semibold text-fg hover:bg-surface-elevated"
            >
              <Settings2 className="h-3.5 w-3.5 text-accent-gold" />
              <span className="hidden sm:inline">Pengaturan &amp; SEO</span>
            </button>
            <Button
              variant="secondary"
              size="sm"
              disabled={isPending || reservedWarning}
              onClick={() => handleSave('draft')}
            >
              <Save className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Draf</span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={isPending}
              disabled={reservedWarning}
              onClick={() => handleSave('published')}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Terbitkan
            </Button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-auto">
          <PuckPageEditorClient
            initialData={puckData as unknown as Record<string, unknown>}
            onChange={(nextData) => setPuckData(nextData)}
            onPublish={(nextData) => {
              setPuckData(nextData);
              handleSave('published', nextData);
            }}
          />
        </div>

        {/* Slide-over Settings & SEO Drawer */}
        {settingsDrawerOpen ? (
          <div
            className="fixed inset-0 z-[60] bg-black/45 backdrop-blur-xs"
            onClick={() => setSettingsDrawerOpen(false)}
          >
            <aside
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-y-0 right-0 flex w-[min(360px,90vw)] flex-col border-l border-line bg-surface p-5 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-serif text-lg font-semibold text-fg">
                  Pengaturan Laman &amp; SEO
                </h2>
                <button
                  type="button"
                  onClick={() => setSettingsDrawerOpen(false)}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface-soft text-fg-secondary"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto pr-1">{settingsPanelContent}</div>
            </aside>
          </div>
        ) : null}
      </div>
    );
  }

  // CALM EDITORIAL (TIPTAP PRO) MODE
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/admin/pages"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-fg-secondary hover:bg-surface-elevated"
            aria-label="Kembali ke daftar laman"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="font-serif truncate text-2xl font-semibold text-fg">
              {initialPage ? 'Sunting Laman Statis' : 'Buat Laman Statis Baru'}
            </h1>
            <p className="text-xs text-fg-muted">
              Route publik otomatis: <span className="font-mono">/{slug || 'nama-laman'}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setEditorMode('visual')}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-gold-400/70 bg-gold-soft px-3.5 text-xs font-semibold text-[#8a5a10] hover:brightness-95"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Buka Visual Builder (Layar Penuh)
          </button>
          {initialPage ? (
            <Button
              variant="outline"
              size="sm"
              className="border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/15"
              disabled={isPending}
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus
            </Button>
          ) : null}
          <Button
            variant="outline"
            size="sm"
            disabled={isPending || reservedWarning}
            onClick={() => handleSave('draft')}
          >
            <Save className="h-3.5 w-3.5" />
            Simpan Draf
          </Button>
          <Button
            size="sm"
            loading={isPending}
            disabled={reservedWarning}
            onClick={() => handleSave('published')}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Terbitkan
          </Button>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_310px]">
        <div className="mx-auto w-full max-w-[820px] min-w-0 space-y-4">
          <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs sm:p-6">
            <textarea
              rows={2}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (!slugEdited) setSlug(slugifyTitle(e.target.value));
                e.currentTarget.style.height = 'auto';
                e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
              }}
              placeholder="Contoh: Tentang Nahdlatut Turats"
              className="font-serif w-full resize-none overflow-hidden bg-transparent text-2xl font-semibold text-fg placeholder:text-fg-muted/55 outline-none sm:text-3xl"
            />
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-dashed border-line pt-3 text-xs">
              <span className="text-fg-muted">URL Laman:</span>
              <span className="rounded bg-surface-elevated px-2 py-1 font-mono text-[11px] text-fg-secondary">
                /
              </span>
              <input
                type="text"
                value={slug}
                onChange={(e) => {
                  setSlugEdited(true);
                  setSlug(slugifyTitle(e.target.value));
                }}
                className="h-8 min-w-[140px] flex-1 rounded-md border border-line bg-surface-soft px-2 font-mono text-[11px] text-fg outline-none focus:border-brand"
              />
            </div>
            {reservedWarning ? (
              <p className="mt-2 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                Slug &ldquo;{slug}&rdquo; dicadangkan oleh route sistem. Pilih slug lain.
              </p>
            ) : null}
          </div>

          <TiptapEditor initialHtml={body.html} onChange={setBody} />
        </div>

        <aside className="lg:sticky lg:top-20">{settingsPanelContent}</aside>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        tone="danger"
        title={`Hapus laman "${title || 'ini'}"?`}
        description="Laman statis ini akan dihapus permanen dan URL publiknya akan mengembalikan 404."
        confirmLabel="Ya, Hapus Laman"
        loading={isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
