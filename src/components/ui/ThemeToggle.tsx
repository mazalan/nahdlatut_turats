'use client';

import { useSyncExternalStore } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Check, Monitor, Moon, Sparkles, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { cn } from '@/lib/ui/cn';

const noopSubscribe = (): (() => void) => () => undefined;

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );

  const activeIcon =
    !mounted ? (
      <Sun className="h-4 w-4" />
    ) : theme === 'white' ? (
      <Sparkles className="h-4 w-4 text-slate-700" />
    ) : resolvedTheme === 'dark' ? (
      <Moon className="h-4 w-4 text-accent-gold" />
    ) : (
      <Sun className="h-4 w-4 text-gold-600" />
    );

  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label="Ubah tema tampilan (Krem / Putih Bersih / Gelap / Sistem)"
          title="Ubah tema tampilan"
          className={cn(
            'inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-line bg-surface-soft text-fg transition hover:border-line-strong hover:bg-surface-elevated focus-visible:ring-2 focus-visible:ring-brand/35 outline-none',
            className,
          )}
        >
          {activeIcon}
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-[90] min-w-[188px] rounded-xl border border-line bg-surface p-1.5 text-xs shadow-xl"
        >
          {[
            { id: 'light', label: 'Krem (Parchment)', icon: Sun },
            { id: 'white', label: 'Putih Bersih (Studio)', icon: Sparkles },
            { id: 'dark', label: 'Gelap (Obsidian)', icon: Moon },
            { id: 'system', label: 'Ikuti Sistem', icon: Monitor },
          ].map((opt) => {
            const Icon = opt.icon;
            const active = mounted && theme === opt.id;
            return (
              <DropdownMenu.Item
                key={opt.id}
                onSelect={() => setTheme(opt.id)}
                className={cn(
                  'flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 font-medium outline-none transition',
                  active
                    ? 'bg-brand-soft text-brand font-semibold'
                    : 'text-fg-secondary hover:bg-surface-elevated hover:text-fg',
                )}
              >
                <span className="flex items-center gap-2">
                  <Icon className="h-3.5 w-3.5" />
                  <span>{opt.label}</span>
                </span>
                {active ? <Check className="h-3.5 w-3.5 shrink-0" /> : null}
              </DropdownMenu.Item>
            );
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
