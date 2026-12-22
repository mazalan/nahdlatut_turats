'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/ui/cn';

export interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
}

const MAX_W: Readonly<Record<NonNullable<ModalProps['size']>, string>> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
};

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  size = 'md',
  children,
}: ModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="mobile-overlay-enter fixed inset-0 z-[95] bg-emerald-950/55 backdrop-blur-[2px]" />
        <Dialog.Content
          className={cn(
            // Mobile (<sm): Native Bottom Sheet with drag handle & safe-area padding
            'mobile-sheet-enter fixed inset-x-0 bottom-0 z-[96] flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-line bg-surface text-fg shadow-2xl outline-none',
            // Desktop (sm+): Classic centered dialog
            'sm:inset-auto sm:top-1/2 sm:left-1/2 sm:max-h-[88dvh] sm:w-[92vw] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:border',
            MAX_W[size],
          )}
        >
          <div className="mx-auto mt-2.5 h-1.5 w-11 shrink-0 rounded-full bg-line sm:hidden" />
          <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5 sm:py-4">
            <div className="min-w-0">
              <Dialog.Title className="font-serif text-lg font-semibold text-fg sm:text-xl">
                {title}
              </Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-0.5 text-xs text-fg-muted">
                  {description}
                </Dialog.Description>
              ) : null}
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Tutup dialog"
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line text-fg-muted transition active:scale-95 hover:bg-surface-elevated hover:text-fg sm:rounded-lg"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain p-4 pb-[max(16px,env(safe-area-inset-bottom))] sm:p-5">
            {children}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  side?: 'right' | 'left' | 'bottom';
  children: React.ReactNode;
}

export function Drawer({
  open,
  onOpenChange,
  title,
  description,
  side = 'right',
  children,
}: DrawerProps) {
  const positionClass =
    side === 'right'
      ? 'inset-y-0 right-0 h-full w-[min(440px,94vw)] border-l'
      : side === 'left'
        ? 'inset-y-0 left-0 h-full w-[min(440px,94vw)] border-r'
        : 'inset-x-0 bottom-0 max-h-[85dvh] rounded-t-3xl border-t';

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[95] bg-emerald-950/55 backdrop-blur-[2px]" />
        <Dialog.Content
          className={cn(
            'fixed z-[96] flex flex-col border-line bg-surface text-fg shadow-2xl outline-none',
            positionClass,
          )}
        >
          {side === 'bottom' ? (
            <div className="mx-auto mt-2.5 h-1.5 w-12 rounded-full bg-line" />
          ) : null}
          <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
            <div className="min-w-0">
              <Dialog.Title className="font-serif text-xl font-semibold text-fg">
                {title}
              </Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-0.5 text-xs text-fg-muted">
                  {description}
                </Dialog.Description>
              ) : null}
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Tutup panel"
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-line text-fg-muted transition hover:bg-surface-elevated hover:text-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>
          <div className="flex-1 overflow-y-auto p-5">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
