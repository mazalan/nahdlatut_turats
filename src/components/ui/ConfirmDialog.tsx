'use client';

import { useState } from 'react';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import { AlertTriangle, Info, Trash2 } from 'lucide-react';
import { Button } from './Button';
import { cn } from '@/lib/ui/cn';

export type ConfirmTone = 'danger' | 'warning' | 'info';

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
  /** Optional text user must type to unlock confirmation (for destructive actions). */
  confirmTextMatch?: string;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
}

const TONE_ICON_STYLES: Readonly<Record<ConfirmTone, string>> = {
  danger: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
  warning: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  info: 'bg-brand-soft text-brand',
};

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Ya, Lanjutkan',
  cancelLabel = 'Batal',
  tone = 'danger',
  confirmTextMatch,
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  const [typed, setTyped] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const busy = loading || submitting;
  const requiresMatch = Boolean(confirmTextMatch && confirmTextMatch.length > 0);
  const matchOk = !requiresMatch || typed.trim() === confirmTextMatch;

  const Icon = tone === 'danger' ? Trash2 : tone === 'warning' ? AlertTriangle : Info;

  async function handleConfirmClick(e: React.MouseEvent<HTMLButtonElement>): Promise<void> {
    e.preventDefault();
    if (!matchOk || busy) return;
    setSubmitting(true);
    try {
      await onConfirm();
      setTyped('');
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!busy) {
          if (!next) setTyped('');
          onOpenChange(next);
        }
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-[100] bg-emerald-950/55 backdrop-blur-[2px]" />
        <AlertDialog.Content className="fixed top-1/2 left-1/2 z-[101] w-[min(440px,92vw)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-line bg-surface p-6 text-fg shadow-2xl outline-none">
          <div className="flex items-start gap-3.5">
            <span
              className={cn(
                'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                TONE_ICON_STYLES[tone],
              )}
            >
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <AlertDialog.Title className="font-serif text-xl font-semibold text-fg">
                {title}
              </AlertDialog.Title>
              <AlertDialog.Description className="mt-1.5 text-xs leading-relaxed text-fg-muted">
                {description}
              </AlertDialog.Description>
            </div>
          </div>

          {requiresMatch ? (
            <div className="mt-4 rounded-xl border border-line bg-surface-soft p-3 text-xs">
              <label className="block font-medium text-fg-secondary">
                Ketik <code className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono font-semibold text-fg">{confirmTextMatch}</code> untuk mengonfirmasi:
                <input
                  type="text"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  placeholder={confirmTextMatch}
                  className="mt-2 h-9 w-full rounded-lg border border-line bg-surface px-3 text-xs text-fg outline-none focus:border-brand"
                />
              </label>
            </div>
          ) : null}

          <div className="mt-6 flex items-center justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Button variant="outline" size="sm" disabled={busy}>
                {cancelLabel}
              </Button>
            </AlertDialog.Cancel>
            <Button
              variant={tone === 'danger' ? 'danger' : tone === 'warning' ? 'gold' : 'primary'}
              size="sm"
              loading={busy}
              disabled={!matchOk}
              onClick={(e) => void handleConfirmClick(e)}
            >
              {confirmLabel}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
