'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { BookOpen, Download, Heart, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { authClient } from '@/lib/auth/client';
import { MaktabahReferenceSearch } from '@/components/features/maktabah/MaktabahReferenceSearch';
import type { UserLibraryBookItem } from '@/lib/dal/maktabah-library';

type PortalTab = 'all' | 'references' | 'library';

export function MaktabahPortalShell({ children }: { children: React.ReactNode }) {
  const { data: session } = authClient.useSession();
  const isLoggedIn = Boolean(session?.user);

  const [tab, setTab] = useState<PortalTab>('all');
  const [libraryItems, setLibraryItems] = useState<UserLibraryBookItem[]>([]);
  const [libLoading, setLibLoading] = useState(false);

  const loadLibrary = useCallback(async () => {
    if (!isLoggedIn) return;
    setLibLoading(true);
    try {
      const res = await fetch('/api/maktabah/library');
      if (!res.ok) return;
      const json = (await res.json()) as { items?: UserLibraryBookItem[] };
      setLibraryItems(Array.isArray(json.items) ? json.items : []);
    } finally {
      setLibLoading(false);
    }
  }, [isLoggedIn]);

  async function toggleFlag(
    item: UserLibraryBookItem,
    action: 'favorite' | 'download',
    nextVal: boolean,
  ) {
    const res = await fetch('/api/maktabah/library', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookId: item.bookId, action, value: nextVal }),
    });
    if (res.ok) {
      toast.success(
        action === 'download'
          ? nextVal
            ? 'Ditambahkan ke Rak Unduhan.'
            : 'Dihapus dari Rak Unduhan.'
          : nextVal
            ? 'Ditambahkan ke Favorit.'
            : 'Dihapus dari Favorit.',
      );
      await loadLibrary();
    }
  }

  return (
    <div className="space-y-6">
      {/* Clean top tab strip — "Diunduh & Favorit" ONLY appears when logged in! */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div
          role="tablist"
          aria-label="Mode jelajah Maktabah"
          className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'all'}
            onClick={() => setTab('all')}
            className={`shrink-0 cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition sm:text-sm ${
              tab === 'all'
                ? 'bg-brand text-brand-fg shadow-xs'
                : 'bg-surface text-fg-secondary hover:bg-surface-soft hover:text-fg'
            }`}
          >
            Semua Kitab
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'references'}
            onClick={() => setTab('references')}
            className={`shrink-0 cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition sm:text-sm ${
              tab === 'references'
                ? 'bg-brand text-brand-fg shadow-xs'
                : 'bg-surface text-fg-secondary hover:bg-surface-soft hover:text-fg'
            }`}
          >
            Cari Isi / Takhrij
          </button>

          {isLoggedIn ? (
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'library'}
              onClick={() => {
              setTab('library');
              void loadLibrary();
            }}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                tab === 'library'
                  ? 'bg-brand text-brand-fg shadow-xs'
                  : 'bg-surface text-fg-secondary hover:bg-surface-soft hover:text-fg'
              }`}
            >
              <Download className="h-3.5 w-3.5" />
              Diunduh &amp; Favorit
            </button>
          ) : null}
        </div>
      </div>

      <div className={tab === 'all' ? 'block' : 'hidden'}>{children}</div>

      {tab === 'references' ? <MaktabahReferenceSearch /> : null}

      {tab === 'library' && isLoggedIn ? (
        <section aria-label="Rak Unduhan dan Favorit" className="space-y-4">
          {libLoading ? (
            <div className="space-y-3">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-soft">
                <motion.div
                  className="h-full w-1/3 rounded-full bg-brand"
                  animate={{ x: ['-100%', '350%'] }}
                  transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
                />
              </div>
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-fg-muted">
                <Loader2 className="h-4 w-4 animate-spin text-brand" />
                Memuat rak kitab pribadi Anda…
              </div>
            </div>
          ) : libraryItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
              <BookOpen className="mx-auto mb-2.5 h-9 w-9 text-fg-muted opacity-45" />
              <p className="font-serif text-lg font-semibold text-fg">
                Rak Unduhan &amp; Favorit masih kosong
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs text-fg-muted">
                Buka salah satu kitab lalu tekan tombol <strong>Unduh</strong> atau{' '}
                <strong>Favorit</strong> untuk menyimpannya di rak pribadi beserta bookmark dan
                stabilo Anda.
              </p>
              <button
                type="button"
                onClick={() => setTab('all')}
                className="mt-4 inline-flex h-9 cursor-pointer items-center rounded-full bg-brand px-5 text-xs font-semibold text-brand-fg hover:bg-brand-hover"
              >
                Jelajahi Semua Kitab
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {libraryItems.map((item) => (
                <article
                  key={item.bookId}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-line bg-surface p-4 shadow-2xs transition hover:border-line-strong"
                >
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2 text-[10.5px]">
                      <span className="font-semibold text-brand">{item.categoryNameId}</span>
                      <div className="flex items-center gap-1">
                        {item.isDownloaded ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                            <Download className="h-3 w-3" />
                            Diunduh
                          </span>
                        ) : null}
                        {item.isFavorite ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                            <Heart className="h-3 w-3 fill-current" />
                            Favorit
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <h3 lang="ar" dir="rtl" className="font-arab text-lg font-bold text-fg">
                      {item.titleAr}
                    </h3>
                    <p lang="ar" dir="rtl" className="font-arab text-xs text-fg-muted">
                      {item.authorNameAr}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
                    <Link
                      href={`/kitab/${item.slug}?v=${item.lastVolumeNumber}&p=${item.lastPageNumber}&ed=${item.preferredEdition}`}
                      className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full bg-brand px-3 text-xs font-semibold text-brand-fg hover:bg-brand-hover"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      {item.lastPageNumber > 1
                        ? `Lanjut Hlm. ${item.lastPageNumber}`
                        : 'Buka Kitab'}
                    </Link>
                    <button
                      type="button"
                      title={item.isDownloaded ? 'Hapus dari Diunduh' : 'Tandai Diunduh'}
                      onClick={() =>
                        void toggleFlag(
                          item,
                          item.isDownloaded ? 'download' : 'favorite',
                          false,
                        )
                      }
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-line text-fg-muted hover:border-rose-300 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
