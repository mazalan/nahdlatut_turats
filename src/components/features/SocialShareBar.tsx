'use client';

import { useState, useSyncExternalStore } from 'react';
import { Check, Link2, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { buildSocialShareLinks } from '@/lib/share';

interface SocialShareBarProps {
  path: string;
  title: string;
  summary?: string;
  variant?: 'card' | 'inline';
  label?: string;
}

const DEFAULT_BASE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, '') || 'https://nahdlatutturats.id';

const subscribeNoop = (): (() => void) => () => {};

export function SocialShareBar({
  path,
  title,
  summary,
  variant = 'card',
  label = 'Bagikan tulisan ini',
}: SocialShareBarProps) {
  const [copied, setCopied] = useState(false);
  const origin = useSyncExternalStore(
    subscribeNoop,
    () => window.location.origin,
    () => DEFAULT_BASE_URL,
  );
  const canNativeShare = useSyncExternalStore(
    subscribeNoop,
    () => typeof navigator !== 'undefined' && typeof navigator.share === 'function',
    () => false,
  );

  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const resolvedUrl = `${origin}${cleanPath}`;

  const links = buildSocialShareLinks({
    url: resolvedUrl,
    title,
    summary,
  });

  async function handleCopyLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(resolvedUrl);
      setCopied(true);
      toast.success('Tautan berhasil disalin.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Gagal menyalin tautan.');
    }
  }

  async function handleNativeShare(): Promise<void> {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      await handleCopyLink();
      return;
    }
    try {
      await navigator.share({
        title,
        text: summary ? `${title} — ${summary.slice(0, 140)}` : title,
        url: resolvedUrl,
      });
    } catch {
      // User dismissed native share sheet
    }
  }

  const btnBase =
    'inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface px-3 text-xs font-semibold text-fg transition active:scale-95 hover:border-brand hover:text-brand';

  const buttons = (
    <div className="no-scrollbar -mx-1 flex flex-nowrap items-center gap-2 overflow-x-auto px-1 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
      <a
        href={links.whatsapp}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Bagikan ke WhatsApp"
        className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-600/25 bg-emerald-600/10 px-3.5 text-xs font-semibold text-emerald-800 transition active:scale-95 hover:bg-emerald-600 hover:text-white dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-600 dark:hover:text-white"
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
          <path d="M12.04 2a9.9 9.9 0 0 0-8.57 14.87L2 22l5.28-1.38A9.9 9.9 0 1 0 12.04 2Zm5.78 14.04c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.12-.42-.13-.96-.31-1.65-.61-2.91-1.26-4.81-4.2-4.96-4.4-.14-.2-1.19-1.58-1.19-3.02 0-1.44.75-2.15 1.02-2.44.27-.29.58-.36.78-.36h.56c.18 0 .42-.07.66.5.24.58.82 2 .89 2.15.07.15.12.32.02.52-.1.2-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.76 1.25 1.63 2.02 1.12 1 2.06 1.31 2.35 1.46.29.15.46.12.63-.07.17-.2.73-.85.92-1.14.2-.29.39-.24.66-.15.27.1 1.7.8 1.99.95.29.15.49.22.56.34.07.12.07.7-.17 1.38Z" />
        </svg>
        WhatsApp
      </a>

      <a
        href={links.x}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Bagikan ke X"
        className={btnBase}
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
        </svg>
        X
      </a>

      <a
        href={links.facebook}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Bagikan ke Facebook"
        className={btnBase}
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
          <path d="M13.5 21v-7.2h2.4l.36-2.8H13.5V9.2c0-.81.23-1.36 1.39-1.36h1.48V5.34c-.26-.03-1.14-.11-2.17-.11-2.15 0-3.62 1.31-3.62 3.72V11H8.15v2.8h2.43V21h2.92Z" />
        </svg>
        Facebook
      </a>

      <a
        href={links.telegram}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Bagikan ke Telegram"
        className={btnBase}
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
          <path d="M21.2 4.3c.3-.1.6.2.5.6l-3.1 14.7c-.1.5-.6.7-1 .4l-4.4-3.3-2.2 2.1c-.2.2-.6.1-.7-.2l-.8-4.5 9.1-7.8-11 6.8-4.3-1.4c-.5-.2-.5-.8 0-1L21.2 4.3Z" />
        </svg>
        Telegram
      </a>

      <a
        href={links.linkedin}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Bagikan ke LinkedIn"
        className={btnBase}
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
          <path d="M6.94 8.5H3.56V19.5h3.38V8.5ZM5.25 3.5a1.96 1.96 0 1 0 0 3.92 1.96 1.96 0 0 0 0-3.92ZM20.44 13.02c0-3.15-1.68-4.62-3.92-4.62-1.81 0-2.62 1-3.07 1.7V8.5h-3.38c.04.96 0 11 0 11h3.38v-6.14c0-.33.02-.66.12-.89.26-.66.86-1.34 1.87-1.34 1.32 0 1.85 1.01 1.85 2.49V19.5h3.38v-6.48h-.23Z" />
        </svg>
        LinkedIn
      </a>

      <button type="button" onClick={() => void handleCopyLink()} className={btnBase}>
        {copied ? (
          <Check className="h-3.5 w-3.5 text-emerald-600" />
        ) : (
          <Link2 className="h-3.5 w-3.5" />
        )}
        {copied ? 'Tersalin' : 'Salin Tautan'}
      </button>

      {canNativeShare ? (
        <button
          type="button"
          onClick={() => void handleNativeShare()}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-brand px-3.5 text-xs font-semibold text-brand-fg shadow-xs transition hover:bg-brand-hover"
        >
          <Share2 className="h-3.5 w-3.5" />
          Lainnya
        </button>
      ) : null}
    </div>
  );

  if (variant === 'inline') {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-line py-3.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-fg-secondary">
          <Share2 className="h-3.5 w-3.5 text-brand" />
          {label}
        </span>
        {buttons}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-line bg-surface-soft/85 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
            <Share2 className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-bold text-fg">{label}</p>
            <p className="text-[11px] text-fg-muted">
              Sebarkan khazanah keilmuan Nusantara ke jaringan Anda
            </p>
          </div>
        </div>
        {buttons}
      </div>
    </div>
  );
}
