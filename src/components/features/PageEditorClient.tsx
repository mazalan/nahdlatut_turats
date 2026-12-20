'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Save, Trash2 } from 'lucide-react';
import { deletePageAction, savePageAction } from '@/app/admin/cms/actions';
import type { AdminPageDetail } from '@/lib/dal/cms';
import { isReservedSlug, slugifyTitle } from '@/lib/validators/cms';
import { TiptapEditor, type TiptapEditorValue } from './editor/TiptapEditor';

interface PageEditorClientProps {
  initialPage?: AdminPageDetail | null;
}

export function PageEditorClient({ initialPage }: PageEditorClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const [title, setTitle] = useState(initialPage?.title ?? '');
  const [slug, setSlug] = useState(initialPage?.slug ?? '');
  const [slugEdited, setSlugEdited] = useState(Boolean(initialPage));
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

  const reservedWarning = slug.length > 0 && isReservedSlug(slug);

  function handleSave(targetStatus?: typeof status): void {
    setFeedback(null);
    const effectiveStatus = targetStatus ?? status;
    startTransition(async () => {
      const res = await savePageAction({
        id: initialPage?.id,
        title,
        slug,
        bodyHtml: body.html,
        bodyJson: body.json,
        status: effectiveStatus,
        template,
        seoTitle: seoTitle.trim() || null,
        seoDescription: seoDescription.trim() || null,
        canonicalUrl: canonicalUrl.trim(),
        noIndex,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setStatus(effectiveStatus);
        if (!initialPage && res.id) {
          router.push(`/admin/pages/${res.id}`);
        } else {
          router.refresh();
        }
      }
    });
  }

  function handleDelete(): void {
    if (!initialPage) return;
    startTransition(async () => {
      const res = await deletePageAction(initialPage.id);
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        router.push('/admin/pages');
      }
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/pages"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-parchment-300 bg-white text-ink-700 hover:bg-parchment-50"
            aria-label="Kembali ke daftar laman"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="font-serif text-2xl font-semibold text-emerald-950">
              {initialPage ? 'Sunting Laman Statis' : 'Buat Laman Statis Baru'}
            </h1>
            <p className="text-xs text-ink-500">
              Route publik otomatis: <span className="font-mono">/{slug || 'nama-laman'}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {initialPage ? (
            <button
              type="button"
              disabled={isPending}
              onClick={handleDelete}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus
            </button>
          ) : null}
          <button
            type="button"
            disabled={isPending || reservedWarning}
            onClick={() => handleSave('draft')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-parchment-300 bg-white px-4 text-xs font-semibold text-ink-800 hover:bg-parchment-50 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            Simpan Draf
          </button>
          <button
            type="button"
            disabled={isPending || reservedWarning}
            onClick={() => handleSave('published')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-900 px-4 text-xs font-semibold text-parchment-50 hover:bg-emerald-800 disabled:opacity-50"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {isPending ? 'Menyimpan…' : 'Terbitkan'}
          </button>
        </div>
      </div>

      {feedback ? (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-red-300 bg-red-50 text-red-800'
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4">
          <div className="rounded-xl border border-parchment-300 bg-white p-4 shadow-xs">
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-ink-500">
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
              className="font-serif h-12 w-full rounded-lg border border-parchment-300 bg-parchment-50/50 px-3.5 text-xl font-semibold text-emerald-950 outline-none focus:border-emerald-700"
            />
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-ink-500">URL Laman:</span>
              <span className="rounded bg-parchment-100 px-2 py-1 font-mono text-[11px] text-ink-700">
                /
              </span>
              <input
                type="text"
                value={slug}
                onChange={(e) => {
                  setSlugEdited(true);
                  setSlug(slugifyTitle(e.target.value));
                }}
                className="h-7 flex-1 rounded-md border border-parchment-300 px-2 font-mono text-[11px] outline-none focus:border-emerald-700"
              />
            </div>
            {reservedWarning ? (
              <p className="mt-2 text-[11px] font-semibold text-red-700">
                Slug &ldquo;{slug}&rdquo; dicadangkan oleh route sistem. Pilih slug lain.
              </p>
            ) : null}
          </div>

          <TiptapEditor initialHtml={body.html} onChange={setBody} />
        </div>

        <aside className="space-y-4">
          <div className="space-y-3 rounded-xl border border-parchment-300 bg-white p-4 text-xs shadow-xs">
            <h2 className="font-bold uppercase tracking-wide text-emerald-950">Pengaturan Laman</h2>
            <div>
              <label className="mb-1 block font-medium text-ink-700">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as typeof status)}
                className="h-9 w-full rounded-lg border border-parchment-300 bg-white px-2.5"
              >
                <option value="draft">Draf</option>
                <option value="published">Terbit</option>
                <option value="archived">Arsip</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium text-ink-700">Template Tata Letak</label>
              <select
                value={template}
                onChange={(e) => setTemplate(e.target.value as typeof template)}
                className="h-9 w-full rounded-lg border border-parchment-300 bg-white px-2.5"
              >
                <option value="default">Default Editorial</option>
                <option value="landing">Landing / Profil</option>
                <option value="legal">Dokumen Legal</option>
              </select>
            </div>
            <label className="flex items-center gap-2 pt-1 font-medium text-ink-700">
              <input
                type="checkbox"
                checked={noIndex}
                onChange={(e) => setNoIndex(e.target.checked)}
                className="h-4 w-4 accent-emerald-900"
              />
              Sembunyikan dari Mesin Pencari (noindex)
            </label>
          </div>

          <div className="space-y-3 rounded-xl border border-parchment-300 bg-white p-4 text-xs shadow-xs">
            <h2 className="font-bold uppercase tracking-wide text-emerald-950">Metadata SEO</h2>
            <input
              type="text"
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              placeholder="SEO Title (opsional)"
              className="h-9 w-full rounded-lg border border-parchment-300 px-2.5"
            />
            <textarea
              rows={3}
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
              placeholder="Meta description"
              className="w-full rounded-lg border border-parchment-300 px-2.5 py-2"
            />
            <input
              type="url"
              value={canonicalUrl}
              onChange={(e) => setCanonicalUrl(e.target.value)}
              placeholder="Canonical URL (opsional)"
              className="h-9 w-full rounded-lg border border-parchment-300 px-2.5"
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
