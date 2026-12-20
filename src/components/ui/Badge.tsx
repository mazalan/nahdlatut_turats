import { cn } from '@/lib/ui/cn';

export type BadgeTone = 'emerald' | 'gold' | 'sky' | 'amber' | 'rose' | 'neutral';

const TONE_CLASSES: Readonly<Record<BadgeTone, string>> = {
  emerald:
    'bg-brand-soft text-[#0e5138] border-emerald-700/20 dark:text-[#6fd9b6] dark:border-emerald-400/25',
  gold:
    'bg-accent-gold-soft text-[#7d520e] border-gold-500/30 dark:text-gold-300 dark:border-gold-400/30',
  sky:
    'bg-sky-100 text-sky-900 border-sky-300/60 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/25',
  amber:
    'bg-amber-100 text-amber-900 border-amber-300/60 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/25',
  rose:
    'bg-rose-100 text-rose-900 border-rose-300/60 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/25',
  neutral:
    'bg-surface-elevated text-fg-secondary border-line',
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  dot?: boolean;
}

export function Badge({ tone = 'neutral', dot = false, className, children, ...rest }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap',
        TONE_CLASSES[tone],
        className,
      )}
      {...rest}
    >
      {dot ? (
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-85" />
      ) : null}
      {children}
    </span>
  );
}
