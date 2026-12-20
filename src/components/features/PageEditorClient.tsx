'use client';

import { useState, useTransition } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { Data } from '@puckeditor/core';
import { ArrowLeft, CheckCircle2, FileText, LayoutGrid, Loader2, Save, Trash2 } from 'lucide-react';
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
    <div className="flex h-[540px] items-center justify-center rounded-2xl border border-line bg-surface text-xs text-fg-muted">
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

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-4">
          <div className="rounded-xl border border-line bg-surface p-4 shadow-xs">
            <label className="mb-1.5 block text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
              Judul Laman
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (!slugEdited) setSlug(slugifyTitle(e.target.value));
              }}
              placeholder="Contoh: Tentang Nahdlatut Turats"
              className="font-serif h-12 w-full rounded-lg border border-line bg-surface-soft px-3.5 text-lg font-semibold text-fg placeholder:text-fg-muted outline-none focus:border-brand sm:text-xl"
            />
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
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

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface p-3 shadow-xs">
            <span className="text-xs font-semibold text-fg">Mode Penyuntingan Laman</span>
            <div className="inline-flex rounded-xl bg-surface-soft p-1">
              <button
                type="button"
                onClick={() => setEditorMode('editorial')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  editorMode === 'editorial'
                    ? 'bg-brand text-brand-fg shadow-xs'
                    : 'text-fg-secondary hover:text-fg'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                Editorial (Tiptap Pro)
              </button>
              <button
                type="button"
                onClick={() => setEditorMode('visual')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  editorMode === 'visual'
                    ? 'bg-brand text-brand-fg shadow-xs'
                    : 'text-fg-secondary hover:text-fg'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Visual Builder (Puck)
              </button>
            </div>
          </div>

          {editorMode === 'editorial' ? (
            <TiptapEditor initialHtml={body.html} onChange={setBody} />
          ) : (
            <PuckPageEditorClient
              initialData={puckData as unknown as Record<string, unknown>}
              onChange={(nextData) => setPuckData(nextData)}
              onPublish={(nextData) => {
                setPuckData(nextData);
                handleSave('published', nextData);
              }}
            />
          )}
        </div>

        <aside className="space-y-4">
          <div className="space-y-3 rounded-xl border border-line bg-surface p-4 text-xs shadow-xs">
            <h2 className="font-bold tracking-wide text-fg uppercase">Pengaturan Laman</h2>
            <div>
              <label className="mb-1 block font-medium text-fg-secondary">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as typeof status)}
                className="h-9 w-full rounded-lg border border-line bg-surface-soft px-2.5 text-fg outline-none focus:border-brand"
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
                className="h-9 w-full rounded-lg border border-line bg-surface-soft px-2.5 text-fg outline-none focus:border-brand"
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
                className="h-4 w-4 accent-[#0c3b2e] dark:accent-[#2ea07d]"
              />
              Sembunyikan dari Mesin Pencari (noindex)
            </label>
          </div>

          <div className="space-y-3 rounded-xl border border-line bg-surface p-4 text-xs shadow-xs">
            <h2 className="font-bold tracking-wide text-fg uppercase">Metadata SEO</h2>
            <input
              type="text"
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              placeholder="SEO Title (opsional)"
              className="h-9 w-full rounded-lg border border-line bg-surface-soft px-2.5 text-fg placeholder:text-fg-muted outline-none focus:border-brand"
            />
            <textarea
              rows={3}
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
              placeholder="Meta description"
              className="w-full rounded-lg border border-line bg-surface-soft px-2.5 py-2 text-fg placeholder:text-fg-muted outline-none focus:border-brand"
            />
            <input
              type="url"
              value={canonicalUrl}
              onChange={(e) => setCanonicalUrl(e.target.value)}
              placeholder="Canonical URL (opsional)"
              className="h-9 w-full rounded-lg border border-line bg-surface-soft px-2.5 text-fg placeholder:text-fg-muted outline-none focus:border-brand"
            />
          </div>
        </aside>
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
