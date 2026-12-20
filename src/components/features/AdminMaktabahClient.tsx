'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BookOpen, Database, Plus, RefreshCw } from 'lucide-react';
import {
  queueBookSyncJobAction,
  registerMaktabahBookAction,
  seedMaktabahCategoriesAction,
} from '@/app/admin/maktabah/actions';
import type { CoverTheme } from '@/lib/maktabah/categories';
import type { CatalogBookCard } from '@/lib/maktabah/reader-service';

interface AdminMaktabahClientProps {
  source: 'database' | 'fallback';
  categories: { id: string; nameId: string; coverTheme: CoverTheme }[];
  books: CatalogBookCard[];
}

export function AdminMaktabahClient({ source, categories, books }: AdminMaktabahClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const [titleLatin, setTitleLatin] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [authorNameLatin, setAuthorNameLatin] = useState('');
  const [authorNameAr, setAuthorNameAr] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? 'mcat-16');
  const [shamelaBookId, setShamelaBookId] = useState('');
  const [totalPages, setTotalPages] = useState('100');

  function handleRegister(): void {
    setFeedback(null);
    startTransition(async () => {
      const res = await registerMaktabahBookAction({
        titleLatin,
        titleAr,
        authorNameLatin,
        authorNameAr,
        categoryId,
        shamelaBookId: shamelaBookId ? Number(shamelaBookId) : null,
        totalPages: Number(totalPages) || 1,
        totalVolumes: 1,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setTitleLatin('');
        setTitleAr('');
        setAuthorNameLatin('');
        setAuthorNameAr('');
        setShamelaBookId('');
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-emerald-950 sm:text-3xl">
            Manajemen Maktabah Kitab
          </h1>
          <p className="mt-1 text-xs text-ink-500">
            Daftarkan kitab lokal atau hubungkan ke sumber read-through MCP agar setiap halaman
            otomatis tersimpan permanen di PostgreSQL kita.
          </p>
        </div>
        <button
          type="button"
          disabled={isPending}
          onClick={() =>
            startTransition(async () => {
              const res = await seedMaktabahCategoriesAction();
              setFeedback({ ok: res.ok, message: res.message });
              router.refresh();
            })
          }
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-parchment-300 bg-white px-3.5 text-xs font-semibold text-emerald-900 hover:bg-parchment-50 disabled:opacity-50"
        >
          <Database className="h-3.5 w-3.5" />
          Seed 40 Kategori
        </button>
      </div>

      {source === 'fallback' ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          Menampilkan katalog contoh karena tabel <code>maktabah_books</code> belum terhubung/terisi.
        </div>
      ) : null}

      {feedback ? (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
            feedback.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-red-300 bg-red-50 text-red-800'
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      {/* Register Form */}
      <div className="rounded-2xl border border-parchment-300 bg-white p-5 text-xs shadow-xs">
        <h2 className="font-serif mb-3 text-lg font-semibold text-emerald-950">
          Daftarkan Kitab Baru
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <input
            type="text"
            value={titleLatin}
            onChange={(e) => setTitleLatin(e.target.value)}
            placeholder="Judul Latin (mis. Fathul Qarib)"
            className="h-9 rounded-lg border border-parchment-300 px-3"
          />
          <input
            type="text"
            lang="ar"
            dir="rtl"
            value={titleAr}
            onChange={(e) => setTitleAr(e.target.value)}
            placeholder="عنوان الكتاب بالعربية"
            className="font-arab h-9 rounded-lg border border-parchment-300 px-3 text-right text-sm"
          />
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="h-9 rounded-lg border border-parchment-300 bg-white px-2.5"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nameId}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={authorNameLatin}
            onChange={(e) => setAuthorNameLatin(e.target.value)}
            placeholder="Pengarang (Latin)"
            className="h-9 rounded-lg border border-parchment-300 px-3"
          />
          <input
            type="text"
            lang="ar"
            dir="rtl"
            value={authorNameAr}
            onChange={(e) => setAuthorNameAr(e.target.value)}
            placeholder="اسم المؤلف"
            className="font-arab h-9 rounded-lg border border-parchment-300 px-3 text-right text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              value={shamelaBookId}
              onChange={(e) => setShamelaBookId(e.target.value)}
              placeholder="ID Shamela"
              className="h-9 rounded-lg border border-parchment-300 px-2.5"
            />
            <input
              type="number"
              value={totalPages}
              onChange={(e) => setTotalPages(e.target.value)}
              placeholder="Total Hlm"
              className="h-9 rounded-lg border border-parchment-300 px-2.5"
            />
          </div>
        </div>
        <button
          type="button"
          disabled={isPending || !titleLatin.trim() || !titleAr.trim()}
          onClick={handleRegister}
          className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-900 px-4 font-semibold text-parchment-50 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" />
          Daftarkan Kitab
        </button>
      </div>

      {/* Books Table */}
      <div className="overflow-hidden rounded-2xl border border-parchment-300 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-parchment-200 bg-parchment-50 text-[11px] font-semibold uppercase tracking-wide text-ink-500">
              <tr>
                <th className="px-4 py-3">Kitab</th>
                <th className="px-4 py-3">Disiplin</th>
                <th className="px-4 py-3">ID Eksternal</th>
                <th className="px-4 py-3">Status Sync</th>
                <th className="px-4 py-3 text-right">Reader</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-parchment-200">
              {books.map((book) => (
                <tr key={book.id} className="hover:bg-parchment-50/60">
                  <td className="px-4 py-3">
                    <strong className="block text-sm text-emerald-950">{book.titleLatin}</strong>
                    <span lang="ar" dir="rtl" className="font-arab text-xs text-ink-500">
                      {book.titleAr}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-ink-700">{book.categoryNameId}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-ink-600">
                    {book.shamelaBookId ?? 'Lokal'}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        book.syncStatus === 'complete'
                          ? 'bg-emerald-soft text-emerald-900'
                          : 'bg-gold-soft text-[#8a5a10]'
                      }`}
                    >
                      {book.syncStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {book.shamelaBookId ? (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              const res = await queueBookSyncJobAction(book.id);
                              setFeedback({ ok: res.ok, message: res.message });
                              router.refresh();
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Sync
                        </button>
                      ) : null}
                      <Link
                        href={`/kitab/${book.slug}`}
                        className="inline-flex items-center gap-1 rounded-md border border-parchment-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-parchment-50"
                      >
                        <BookOpen className="h-3 w-3" />
                        Buka
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
