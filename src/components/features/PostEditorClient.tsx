'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, History, Save, Search, Trash2 } from 'lucide-react';
import { deletePostAction, savePostAction } from '@/app/admin/cms/actions';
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
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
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
    setFeedback(null);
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
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setStatus(effectiveStatus);
        setRevisionNote('');
        if (!initialPost && res.id) {
          router.push(`/admin/posts/${res.id}`);
        } else {
          router.refresh();
        }
      }
    });
  }

  function handleDelete(): void {
    if (!initialPost) return;
    startTransition(async () => {
      const res = await deletePostAction(initialPost.id);
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        router.push('/admin/posts');
      }
    });
  }

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/posts"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-parchment-300 bg-white text-ink-700 hover:bg-parchment-50"
            aria-label="Kembali ke daftar artikel"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="font-serif text-2xl font-semibold text-emerald-950">
              {initialPost ? 'Sunting Artikel & Wacana' : 'Tulis Artikel Baru'}
            </h1>
            <p className="text-xs text-ink-500">
              Tiptap Block Editor · Dual JSON + HTML tersanitasi · Revision History otomatis
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {initialPost ? (
            <button
              type="button"
              disabled={isPending}
              onClick={handleDelete}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus
            </button>
          ) : null}
          <button
            type="button"
            disabled={isPending}
            onClick={() => handleSave('draft')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-parchment-300 bg-white px-4 text-xs font-semibold text-ink-800 hover:bg-parchment-50 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            Simpan Draf
          </button>
          <button
            type="button"
            disabled={isPending}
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

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-parchment-300">
        {(
          [
            { key: 'content', label: 'Konten & Editor' },
            { key: 'seo', label: 'SEO & Open Graph', icon: Search },
            { key: 'revisions', label: `Riwayat Revisi (${initialPost?.revisions.length ?? 0})`, icon: History },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
              activeTab === tab.key
                ? 'border-emerald-900 text-emerald-950'
                : 'border-transparent text-ink-500 hover:text-ink-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        {/* Main Column */}
        <div className="space-y-4">
          {activeTab === 'content' ? (
            <>
              <div className="rounded-xl border border-parchment-300 bg-white p-4 shadow-xs">
                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-ink-500">
                  Judul Artikel
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="Contoh: Menelusuri Sanad Keilmuan Syaikh Nawawi al-Bantani"
                  className="font-serif h-12 w-full rounded-lg border border-parchment-300 bg-parchment-50/50 px-3.5 text-xl font-semibold text-emerald-950 outline-none focus:border-emerald-700"
                />
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-ink-500">Permalink:</span>
                  <span className="rounded bg-parchment-100 px-2 py-1 font-mono text-[11px] text-ink-700">
                    /wacana/
                  </span>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => {
                      setSlugEdited(true);
                      setSlug(slugifyTitle(e.target.value));
                    }}
                    className="h-7 flex-1 rounded-md border border-parchment-300 px-2 font-mono text-[11px] text-emerald-950 outline-none focus:border-emerald-700"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-parchment-300 bg-white p-4 shadow-xs">
                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-ink-500">
                  Ringkasan / Excerpt
                </label>
                <textarea
                  rows={2}
                  value={excerpt}
                  onChange={(e) => setExcerpt(e.target.value)}
                  placeholder="Ringkasan padat 1–2 kalimat untuk kartu artikel dan meta description default."
                  className="w-full rounded-lg border border-parchment-300 bg-parchment-50/50 px-3 py-2 text-xs leading-relaxed text-ink-900 outline-none focus:border-emerald-700"
                />
              </div>

              <TiptapEditor initialHtml={body.html} onChange={setBody} />
            </>
          ) : null}

          {activeTab === 'seo' ? (
            <div className="space-y-4 rounded-xl border border-parchment-300 bg-white p-5 shadow-xs">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-700">SEO Title</label>
                <input
                  type="text"
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  placeholder={title || 'Otomatis mengikuti judul artikel'}
                  className="h-10 w-full rounded-lg border border-parchment-300 px-3 text-xs outline-none focus:border-emerald-700"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-700">
                  Meta Description
                </label>
                <textarea
                  rows={3}
                  value={seoDescription}
                  onChange={(e) => setSeoDescription(e.target.value)}
                  placeholder={excerpt || 'Deskripsi singkat untuk hasil pencarian Google (140–160 karakter).'}
                  className="w-full rounded-lg border border-parchment-300 px-3 py-2 text-xs outline-none focus:border-emerald-700"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-700">
                  Canonical URL (Opsional)
                </label>
                <input
                  type="url"
                  value={canonicalUrl}
                  onChange={(e) => setCanonicalUrl(e.target.value)}
                  placeholder="https://nahdlatutturats.id/wacana/..."
                  className="h-10 w-full rounded-lg border border-parchment-300 px-3 text-xs outline-none focus:border-emerald-700"
                />
              </div>

              {/* Google SERP Preview */}
              <div className="rounded-lg border border-parchment-200 bg-parchment-50 p-4">
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-ink-500">
                  Pratinjau Hasil Pencarian
                </p>
                <p className="text-[11px] text-emerald-800">
                  https://nahdlatutturats.id/wacana/{slug || 'slug-artikel'}
                </p>
                <p className="mt-0.5 text-base font-medium text-[#1a0dab]">
                  {seoTitle || title || 'Judul Artikel — Nahdlatut Turats'}
                </p>
                <p className="mt-1 line-clamp-2 text-xs text-ink-600">
                  {seoDescription ||
                    excerpt ||
                    'Ringkasan artikel akan tampil di sini pada indeks mesin pencari.'}
                </p>
              </div>
            </div>
          ) : null}

          {activeTab === 'revisions' ? (
            <div className="rounded-xl border border-parchment-300 bg-white p-5 shadow-xs">
              <h2 className="font-serif mb-3 text-lg font-semibold text-emerald-950">
                Riwayat Revisi Naskah
              </h2>
              {!initialPost || initialPost.revisions.length === 0 ? (
                <p className="text-xs text-ink-500">
                  Belum ada riwayat revisi. Setiap kali disimpan, snapshot baru akan tercatat otomatis.
                </p>
              ) : (
                <ul className="divide-y divide-parchment-200">
                  {initialPost.revisions.map((rev) => (
                    <li key={rev.id} className="flex items-start justify-between gap-3 py-3 text-xs">
                      <div>
                        <strong className="block text-emerald-950">{rev.title}</strong>
                        <span className="text-ink-500">
                          {rev.editorName} · {rev.revisionNote}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-ink-500">
                        {new Date(rev.createdAt).toLocaleString('id-ID')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </div>

        {/* Sidebar Metabox */}
        <aside className="space-y-4">
          <div className="rounded-xl border border-parchment-300 bg-white p-4 shadow-xs">
            <h2 className="mb-3 text-xs font-bold uppercase tracking-wide text-emerald-950">
              Publikasi &amp; Status
            </h2>
            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-ink-700">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as typeof status)}
                  className="h-9 w-full rounded-lg border border-parchment-300 bg-white px-2.5 outline-none focus:border-emerald-700"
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
                  <label className="mb-1 block font-medium text-ink-700">Jadwal Terbit</label>
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="h-9 w-full rounded-lg border border-parchment-300 px-2.5 outline-none focus:border-emerald-700"
                  />
                </div>
              ) : null}

              <label className="flex items-center gap-2 pt-1 font-medium text-ink-700">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="h-4 w-4 rounded border-parchment-300 accent-emerald-900"
                />
                Jadikan Sorotan Utama
              </label>

              <div>
                <label className="mb-1 block font-medium text-ink-700">Catatan Revisi</label>
                <input
                  type="text"
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                  placeholder="Mis. Perbaikan sitasi bab 2"
                  className="h-9 w-full rounded-lg border border-parchment-300 px-2.5 outline-none focus:border-emerald-700"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-parchment-300 bg-white p-4 shadow-xs">
            <h2 className="mb-3 text-xs font-bold uppercase tracking-wide text-emerald-950">
              Kategori &amp; Tag
            </h2>
            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-ink-700">Kategori</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-parchment-300 bg-white px-2.5 outline-none focus:border-emerald-700"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-ink-700">
                  Tag (pisahkan dengan koma)
                </label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="filologi, pegon, banten"
                  className="h-9 w-full rounded-lg border border-parchment-300 px-2.5 outline-none focus:border-emerald-700"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-parchment-300 bg-white p-4 shadow-xs">
            <h2 className="mb-3 text-xs font-bold uppercase tracking-wide text-emerald-950">
              Gambar Sampul
            </h2>
            <input
              type="text"
              value={coverKey}
              onChange={(e) => setCoverKey(e.target.value)}
              placeholder="/images/hero-manuscript.jpg atau URL R2"
              className="h-9 w-full rounded-lg border border-parchment-300 px-2.5 text-xs outline-none focus:border-emerald-700"
            />
            <Link
              href="/admin/media"
              className="mt-2 inline-block text-[11px] font-semibold text-emerald-800 hover:underline"
            >
              Pilih dari Media Library (R2) →
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
