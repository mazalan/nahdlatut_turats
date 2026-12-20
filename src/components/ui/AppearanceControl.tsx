'use client';

import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Check, Type } from 'lucide-react';
import {
  useTypography,
  type FontPreset,
  type FontSizeScale,
} from '@/components/providers/TypographyProvider';
import { cn } from '@/lib/ui/cn';

const FONT_OPTIONS: readonly { value: FontPreset; label: string; desc: string }[] = [
  { value: 'classic', label: 'Klasik Turats', desc: 'Newsreader & Jakarta' },
  { value: 'modern', label: 'Modern Clean', desc: 'Inter (gaya shadcn/ui)' },
];

const SIZE_OPTIONS: readonly { value: FontSizeScale; label: string }[] = [
  { value: 'normal', label: 'Standar' },
  { value: 'comfortable', label: 'Nyaman' },
  { value: 'large', label: 'Besar' },
];

export function AppearanceControl({ className }: { className?: string }) {
  const { fontPreset, fontSize, setFontPreset, setFontSize } = useTypography();

  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label="Pengaturan jenis dan ukuran font"
          title="Jenis & Ukuran Font"
          className={cn(
            'inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-line bg-surface-elevated text-fg transition hover:border-line-strong outline-none focus-visible:ring-2 focus-visible:ring-brand/30',
            className,
          )}
        >
          <Type className="h-4 w-4" />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-[110] w-60 rounded-2xl border border-line bg-surface p-2.5 text-xs text-fg shadow-xl"
        >
          <p className="px-2 pb-1.5 text-[10.5px] font-bold tracking-wider text-accent-gold uppercase">
            Jenis Font
          </p>
          <div className="space-y-1">
            {FONT_OPTIONS.map((opt) => {
              const active = fontPreset === opt.value;
              return (
                <DropdownMenu.Item
                  key={opt.value}
                  onSelect={(e) => {
                    e.preventDefault();
                    setFontPreset(opt.value);
                  }}
                  className={cn(
                    'flex cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 outline-none transition',
                    active
                      ? 'bg-brand-soft font-semibold text-brand'
                      : 'text-fg-secondary hover:bg-surface-elevated hover:text-fg',
                  )}
                >
                  <div>
                    <p className="leading-tight">{opt.label}</p>
                    <p className="text-[10.5px] font-normal opacity-75">{opt.desc}</p>
                  </div>
                  {active ? <Check className="h-3.5 w-3.5 shrink-0" /> : null}
                </DropdownMenu.Item>
              );
            })}
          </div>

          <DropdownMenu.Separator className="my-2 h-px bg-line" />

          <p className="px-2 pb-1.5 text-[10.5px] font-bold tracking-wider text-accent-gold uppercase">
            Ukuran Teks
          </p>
          <div className="grid grid-cols-3 gap-1 px-0.5">
            {SIZE_OPTIONS.map((opt) => {
              const active = fontSize === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFontSize(opt.value)}
                  className={cn(
                    'cursor-pointer rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition',
                    active
                      ? 'border-brand bg-brand text-brand-fg'
                      : 'border-line bg-surface-soft text-fg-secondary hover:border-line-strong hover:text-fg',
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
