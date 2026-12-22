'use client';

import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, ListTree, Quote, Share2, X } from 'lucide-react';
import { toast } from 'sonner';
import type { TocHeading } from '@/lib/editorial/toc';

interface MobileArticleBarProps {
  title: string;
  excerpt: string;
  citation: string;
  headings: TocHeading[];
}

export function MobileArticleBar({
  title,
  excerpt,
  citation,
  headings,
}: MobileArticleBarProps) {
  const [tocOpen, setTocOpen] = useState(false);
  const [copiedCitation, setCopiedCitation] = useState(false);

  async function handleShare(): Promise<void> {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text: excerpt.slice(0, 140), url });
        return;
      } catch {
        // user dismissed
        return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Tautan artikel disalin.');
    } catch {
      toast.error('Gagal menyalin tautan.');
    }
  }

  async function handleCopyCitation(): Promise<void> {
    try {
      await navigator.clipboard.writeText(citation);
      setCopiedCitation(true);
      toast.success('Sitasi artikel disalin.');
      window.setTimeout(() => setCopiedCitation(false), 2000);
    } catch {
      toast.error('Gagal menyalin sitasi.');
    }
  }

  return (
    <>
      {/* Sleek floating mobile reader pill right above MobileBottomNav */}
      <div className="fixed bottom-[calc(70px+env(safe-area-inset-bottom))] left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-full border border-line bg-surface/95 p-1 shadow-xl backdrop-blur-lg md:hidden">
        {headings.length > 0 ? (
          <button
            type="button"
            onClick={() => setTocOpen(true)}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold text-fg active:scale-95 active:bg-surface-soft"
          >
            <ListTree className="h-3.5 w-3.5 text-brand" />
            Isi
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => void handleCopyCitation()}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold text-fg active:scale-95 active:bg-surface-soft"
        >
          {copiedCitation ? (
            <Check className="h-3.5 w-3.5 text-emerald-600" />
          ) : (
            <Quote className="h-3.5 w-3.5 text-accent-gold" />
          )}
          Sitasi
        </button>
        <button
          type="button"
          onClick={() => void handleShare()}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-brand px-3.5 text-[11px] font-semibold text-brand-fg active:scale-95"
        >
          <Share2 className="h-3.5 w-3.5" />
          Bagikan
        </button>
      </div>

      {/* Bottom Sheet Table of Contents */}
      <Dialog.Root open={tocOpen} onOpenChange={setTocOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="mobile-overlay-enter fixed inset-0 z-[95] bg-emerald-950/55 backdrop-blur-[2px] md:hidden" />
          <Dialog.Content className="mobile-sheet-enter fixed inset-x-0 bottom-0 z-[96] flex max-h-[70dvh] flex-col overflow-hidden rounded-t-3xl border-t border-line bg-surface text-fg shadow-2xl outline-none md:hidden">
            <div className="mx-auto mt-2.5 h-1.5 w-11 shrink-0 rounded-full bg-line" />
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <Dialog.Title className="font-serif text-lg font-semibold text-fg">
                Daftar Isi Artikel
              </Dialog.Title>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Tutup daftar isi"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface-soft text-fg-muted"
                >
                  <X className="h-4 w-4" />
                </button>
              </Dialog.Close>
            </div>
            <ul className="flex-1 space-y-1 overflow-y-auto overscroll-contain p-4 pb-[calc(20px+env(safe-area-inset-bottom))] text-sm">
              {headings.map((h) => (
                <li key={h.id}>
                  <a
                    href={`#${h.id}`}
                    onClick={() => setTocOpen(false)}
                    className={`block rounded-xl px-3 py-2.5 transition active:bg-brand-soft ${
                      h.level === 3
                        ? 'pl-7 text-xs text-fg-secondary'
                        : 'font-semibold text-fg'
                    }`}
                  >
                    {h.text}
                  </a>
                </li>
              ))}
            </ul>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
