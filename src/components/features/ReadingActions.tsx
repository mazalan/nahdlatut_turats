'use client';

import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';

export function ReadingProgressBar() {
  const [percent, setPercent] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement;
      const total = h.scrollHeight - h.clientHeight;
      setPercent(total > 0 ? Math.min(100, (h.scrollTop / total) * 100) : 0);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div
      className="fixed top-0 left-0 z-[60] h-[3px] bg-gradient-to-r from-gold-500 to-gold-300 transition-[width] duration-100"
      style={{ width: `${percent}%` }}
      aria-hidden="true"
    />
  );
}

export function CopyCitationButton({ citation }: { citation: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(citation);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-emerald-900 px-4 text-xs font-semibold text-parchment-50 transition hover:bg-emerald-800"
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      <span>{copied ? 'Sitasi Disalin' : 'Salin Sitasi'}</span>
    </button>
  );
}
