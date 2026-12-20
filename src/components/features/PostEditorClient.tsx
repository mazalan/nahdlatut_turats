'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Save, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { deletePostAction, savePostAction } from '@/app/admin/cms/actions';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { AdminPostDetail, CategoryOption } from '@/lib/dal/cms';
import { slugifyTitle } from '@/lib/validators/cms';
import { TiptapEditor, type TiptapEditorValue } from './editor/TiptapEditor';

interface PostEditorClientProps {
  categories: CategoryOption[];
  initialPost?: AdminPostDetail | null;
}

export function PostEditorClient({ categories, initialPost }: PostEditorClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'content' | 'seo' | 'revisions'>('content');

  const [title, setTitle] = useState(initialPost?.title ?? '');
  const [slug, setSlug] = useState(initialPost?.slug ?? '');
  const [slugEdited, setSlugEdited] = useState(Boolean(initialPost));
  const [categoryId, setCategoryId] = useState(initialPost?.categoryId ?? categories[0]?.id ?? '');
  const [excerpt, setExcerpt] = useState(initialPost?.excerpt ?? '');
  const [coverKey, setCoverKey] = useState(initialPost?.coverKey ?? '');
  const [status, setStatus] = useState<'draft' | 'review' | 'revision' | 'scheduled' | 'published'>(
    initialPost?.status ?? 'draft',
  );
  const [isFeatured, setIsFeatured] = useState(initialPost?.isFeatured ?? false);
  const [scheduledAt, setScheduledAt] = useState(
    initialPost?.scheduledAt ? initialPost.scheduledAt.slice(0, 16) : '',
  );
  const [tagsInput, setTagsInput] = useState(initialPost?.tagNames.join(', ') ?? '');
  const [seoTitle, setSeoTitle] = useState(initialPost?.seoTitle ?? '');
  const [seoDescription, setSeoDescription] = useState(initialPost?.seoDescription ?? '');
  const [canonicalUrl, setCanonicalUrl] = useState(initialPost?.canonicalUrl ?? '');
  const [revisionNote, setRevisionNote] = useState('');

  const [body, setBody] = useState<TiptapEditorValue>({
    html: initialPost?.bodyHtml ?? '<p></p>',
    json: initialPost?.bodyJson ?? {},
  });

  function handleTitleChange(next: string): void {
    setTitle(next);
    if (!slugEdited) {
      setSlug(slugifyTitle(next));
    }
  }

  function handleSave(targetStatus?: typeof status): void {
    const effectiveStatus = targetStatus ?? status;
    const tagNames = tagsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    startTransition(async () => {
      const res = await savePostAction({
        id: initialPost?.id,
        title,
        slug,
        categoryId,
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
        tagNames,
        revisionNote: revisionNote.trim() || (initialPost ? 'Pembaruan redaksi' : 'Draf awal'),
      });
      if (res.ok) {
        toast.success(res.message);
        setStatus(effectiveStatus);
        setRevisionNote('');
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/admin/posts"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-fg-secondary hover:bg-surface-elevated"
            aria-label="Kembali ke daftar artikel"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="font-serif truncate text-2xl font-semibold text-fg">
              {initialPost ? 'Sunting Artikel & Wacana' : 'Tulis Artikel Baru'}
            </h1>
            <p className="text-xs text-fg-muted">
              Tiptap Block Editor · Dual JSON + HTML tersanitasi · Revision History otomatis
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {initialPost ? (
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
          <Button variant="outline" size="sm" disabled={isPending} onClick={() => handleSave('draft')}>
            <Save className="h-3.5 w-3.5" />
            Simpan Draf
          </Button>
          <Button size="sm" loading={isPending} onClick={() => handleSave('published')}>
            <CheckCircle2 className="h-3.5 w-3.5" />
            Terbitkan
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-line">
        {(
          [
            { key: 'content', label: 'Konten & Editor' },
            { key: 'seo', label: 'SEO & Open Graph' },
            { key: 'revisions', label: `Riwayat Revisi (${initialPost?.revisions.length ?? 0})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`shrink-0 cursor-pointer border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
              activeTab === tab.key
                ? 'border-brand text-fg'
                : 'border-transparent text-fg-muted hover:text-fg'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          {activeTab === 'content' ? (
            <>
              <div className="rounded-xl border border-line bg-surface p-4 shadow-xs">
                <label className="mb-1.5 block text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
                  Judul Artikel
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="Contoh: Menelusuri Sanad Keilmuan Syaikh Nawawi al-Bantani"
                  className="font-serif h-12 w-full rounded-lg border border-line bg-surface-soft px-3.5 text-lg font-semibold text-fg placeholder:text-fg-muted outline-none focus:border-brand sm:text-xl"
                />
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-fg-muted">Permalink:</span>
                  <span className="rounded bg-surface-elevated px-2 py-1 font-mono text-[11px] text-fg-secondary">
                    /wacana/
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
              </div>

              <div className="rounded-xl border border-line bg-surface p-4 shadow-xs">
                <label className="mb-1.5 block text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
                  Ringkasan / Excerpt
                </label>
                <textarea
                  rows={2}
                  value={excerpt}
                  onChange={(e) => setExcerpt(e.target.value)}
                  placeholder="Ringkasan padat 1–2 kalimat untuk kartu artikel dan meta description default."
                  className="w-full rounded-lg border border-line bg-surface-soft px-3 py-2 text-xs leading-relaxed text-fg placeholder:text-fg-muted outline-none focus:border-brand"
                />
              </div>

              <TiptapEditor initialHtml={body.html} onChange={setBody} />
            </>
          ) : null}

          {activeTab === 'seo' ? (
            <div className="space-y-4 rounded-xl border border-line bg-surface p-5 shadow-xs">
              <div>
                <label className="mb-1 block text-xs font-semibold text-fg-secondary">SEO Title</label>
                <input
                  type="text"
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  placeholder={title || 'Otomatis mengikuti judul artikel'}
                  className="h-10 w-full rounded-lg border border-line bg-surface-soft px-3 text-xs text-fg placeholder:text-fg-muted outline-none focus:border-brand"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-fg-secondary">
                  Meta Description
                </label>
                <textarea
                  rows={3}
                  value={seoDescription}
                  onChange={(e) => setSeoDescription(e.target.value)}
                  placeholder={
                    excerpt || 'Deskripsi singkat untuk hasil pencarian Google (140–160 karakter).'
                  }
                  className="w-full rounded-lg border border-line bg-surface-soft px-3 py-2 text-xs text-fg placeholder:text-fg-muted outline-none focus:border-brand"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-fg-secondary">
                  Canonical URL (Opsional)
                </label>
                <input
                  type="url"
                  value={canonicalUrl}
                  onChange={(e) => setCanonicalUrl(e.target.value)}
                  placeholder="https://nahdlatutturats.id/wacana/..."
                  className="h-10 w-full rounded-lg border border-line bg-surface-soft px-3 text-xs text-fg placeholder:text-fg-muted outline-none focus:border-brand"
                />
              </div>

              <div className="rounded-lg border border-line bg-surface-soft p-4">
                <p className="mb-1 text-[10px] font-semibold tracking-wide text-fg-muted uppercase">
                  Pratinjau Hasil Pencarian
                </p>
                <p className="truncate text-[11px] text-brand">
                  https://nahdlatutturats.id/wacana/{slug || 'slug-artikel'}
                </p>
                <p className="mt-0.5 text-base font-medium text-sky-700 dark:text-sky-400">
                  {seoTitle || title || 'Judul Artikel — Nahdlatut Turats'}
                </p>
                <p className="mt-1 line-clamp-2 text-xs text-fg-muted">
                  {seoDescription ||
                    excerpt ||
                    'Ringkasan artikel akan tampil di sini pada indeks mesin pencari.'}
                </p>
              </div>
            </div>
          ) : null}

          {activeTab === 'revisions' ? (
            <div className="rounded-xl border border-line bg-surface p-5 shadow-xs">
              <h2 className="font-serif mb-3 text-lg font-semibold text-fg">
                Riwayat Revisi Naskah
              </h2>
              {!initialPost || initialPost.revisions.length === 0 ? (
                <p className="text-xs text-fg-muted">
                  Belum ada riwayat revisi. Setiap kali disimpan, snapshot baru akan tercatat
                  otomatis.
                </p>
              ) : (
                <ul className="divide-y divide-line">
                  {initialPost.revisions.map((rev) => (
                    <li
                      key={rev.id}
                      className="flex flex-wrap items-start justify-between gap-2 py-3 text-xs"
                    >
                      <div>
                        <strong className="block text-fg">{rev.title}</strong>
                        <span className="text-fg-muted">
                          {rev.editorName} · {rev.revisionNote}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-fg-muted">
                        {new Date(rev.createdAt).toLocaleString('id-ID')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </div>

        <aside className="space-y-4">
          <div className="rounded-xl border border-line bg-surface p-4 shadow-xs">
            <h2 className="mb-3 text-xs font-bold tracking-wide text-fg uppercase">
              Publikasi &amp; Status
            </h2>
            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-fg-secondary">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as typeof status)}
                  className="h-9 w-full rounded-lg border border-line bg-surface-soft px-2.5 text-fg outline-none focus:border-brand"
                >
                  <option value="draft">Draf</option>
                  <option value="review">Menunggu Kurasi</option>
                  <option value="revision">Perlu Revisi</option>
                  <option value="scheduled">Terjadwal</option>
                  <option value="published">Terbit (Publik)</option>
                </select>
              </div>

              {status === 'scheduled' ? (
                <div>
                  <label className="mb-1 block font-medium text-fg-secondary">Jadwal Terbit</label>
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="h-9 w-full rounded-lg border border-line bg-surface-soft px-2.5 text-fg outline-none focus:border-brand"
                  />
                </div>
              ) : null}

              <label className="flex items-center gap-2 pt-1 font-medium text-fg-secondary">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#0c3b2e] dark:accent-[#2ea07d]"
                />
                Jadikan Sorotan Utama
              </label>

              <div>
                <label className="mb-1 block font-medium text-fg-secondary">Catatan Revisi</label>
                <input
                  type="text"
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                  placeholder="Mis. Perbaikan sitasi bab 2"
                  className="h-9 w-full rounded-lg border border-line bg-surface-soft px-2.5 text-fg placeholder:text-fg-muted outline-none focus:border-brand"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-surface p-4 shadow-xs">
            <h2 className="mb-3 text-xs font-bold tracking-wide text-fg uppercase">
              Kategori &amp; Tag
            </h2>
            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-fg-secondary">Kategori</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-line bg-surface-soft px-2.5 text-fg outline-none focus:border-brand"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-fg-secondary">
                  Tag (pisahkan dengan koma)
                </label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="filologi, pegon, banten"
                  className="h-9 w-full rounded-lg border border-line bg-surface-soft px-2.5 text-fg placeholder:text-fg-muted outline-none focus:border-brand"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-surface p-4 shadow-xs">
            <h2 className="mb-3 text-xs font-bold tracking-wide text-fg uppercase">
              Gambar Sampul
            </h2>
            <input
              type="text"
              value={coverKey}
              onChange={(e) => setCoverKey(e.target.value)}
              placeholder="/images/hero-manuscript.jpg atau URL R2"
              className="h-9 w-full rounded-lg border border-line bg-surface-soft px-2.5 text-xs text-fg placeholder:text-fg-muted outline-none focus:border-brand"
            />
            <Link
              href="/admin/media"
              className="mt-2 inline-block text-[11px] font-semibold text-brand hover:underline"
            >
              Pilih dari Media Library (R2) →
            </Link>
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        tone="danger"
        title={`Hapus artikel "${title || 'ini'}"?`}
        description="Artikel beserta riwayat revisinya akan dihapus permanen dari PostgreSQL."
        confirmLabel="Ya, Hapus Artikel"
        loading={isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
