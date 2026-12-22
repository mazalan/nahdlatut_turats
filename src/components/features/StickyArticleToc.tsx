'use client';

import { useEffect, useState } from 'react';
import { ChevronRight, ListTree } from 'lucide-react';
import type { TocHeading } from '@/lib/editorial/toc';

interface StickyArticleTocProps {
  headings: readonly TocHeading[];
  readMinutes: number;
}

export function StickyArticleToc({ headings, readMinutes }: StickyArticleTocProps) {
  const [activeId, setActiveId] = useState<string>(headings[0]?.id ?? '');
  const [progress, setProgress] = useState<number>(0);

  useEffect(() => {
    if (headings.length === 0) return;

    const handleScroll = (): void => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight > 0) {
        setProgress(Math.min(100, Math.max(0, Math.round((window.scrollY / docHeight) * 100))));
      }

      const offset = 132;
      let current = headings[0]?.id ?? '';
      for (const item of headings) {
        const el = document.getElementById(item.id);
        if (!el) continue;
        const top = el.getBoundingClientRect().top;
        if (top <= offset) {
          current = item.id;
        }
      }
      setActiveId(current);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [headings]);

  if (headings.length === 0) return null;

  function jumpTo(id: string): void {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.history.replaceState(null, '', `#${id}`);
      setActiveId(id);
    }
  }

  return (
    <nav
      aria-label="Daftar isi artikel"
      className="hidden rounded-2xl border border-line bg-surface p-5 shadow-xs lg:block"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ListTree className="h-4 w-4 text-accent-gold" />
          <h3 className="font-serif text-base font-semibold text-fg">Daftar Isi</h3>
        </div>
        <span className="rounded-full bg-surface-soft px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-fg-muted">
          {progress}%
        </span>
      </div>

      <div className="mb-3 h-1 w-full overflow-hidden rounded-full bg-surface-soft">
        <div
          className="h-full rounded-full bg-gradient-to-r from-brand to-accent-gold transition-[width] duration-150"
          style={{ width: `${progress}%` }}
        />
      </div>

      <ul className="max-h-[52vh] space-y-1 overflow-y-auto pr-1 text-[13px]">
        {headings.map((item) => {
          const isActive = activeId === item.id;
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  jumpTo(item.id);
                }}
                className={`group flex items-start gap-2 rounded-lg border-l-2 py-1.5 pr-2 transition-all ${
                  item.level === 3 ? 'pl-5 text-[12px]' : 'pl-3'
                } ${
                  isActive
                    ? 'border-accent-gold bg-brand-soft/60 font-semibold text-brand'
                    : 'border-transparent text-fg-secondary hover:border-line-strong hover:bg-surface-soft hover:text-fg'
                }`}
              >
                <ChevronRight
                  className={`mt-0.5 h-3.5 w-3.5 shrink-0 transition-transform ${
                    isActive
                      ? 'translate-x-0.5 text-accent-gold'
                      : 'text-fg-muted/50 group-hover:translate-x-0.5'
                  }`}
                />
                <span className="line-clamp-2 leading-snug">{item.text}</span>
              </a>
            </li>
          );
        })}
      </ul>

      <p className="mt-3 border-t border-dashed border-line pt-2.5 text-[11px] text-fg-muted">
        {headings.length} bagian · estimasi {readMinutes} menit baca
      </p>
    </nav>
  );
}
