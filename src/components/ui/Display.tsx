import { cn } from '@/lib/ui/cn';

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface-soft px-6 py-12 text-center',
        className,
      )}
    >
      {icon ? (
        <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-elevated text-fg-muted">
          {icon}
        </div>
      ) : null}
      <h3 className="font-serif text-lg font-semibold text-fg">{title}</h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-fg-muted">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  trend,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ReactNode;
  trend?: { text: string; positive?: boolean };
  className?: string;
}) {
  return (
    <div
      className={cn(
        'group rounded-2xl border border-line bg-surface p-5 shadow-xs transition duration-200 hover:border-line-strong hover:shadow-sm',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-bold tracking-wider text-accent-gold uppercase">{label}</p>
        {icon ? (
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-brand-soft text-brand">
            {icon}
          </span>
        ) : null}
      </div>
      <strong className="font-serif mt-2 block text-3xl font-semibold text-fg tabular-nums">
        {value}
      </strong>
      <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
        {hint ? <span className="text-fg-muted">{hint}</span> : <span />}
        {trend ? (
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-[10.5px] font-semibold',
              trend.positive
                ? 'bg-brand-soft text-brand'
                : 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300',
            )}
          >
            {trend.text}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function FormField({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-xs font-semibold text-fg-secondary">
        {label}
        {required ? <span className="ml-0.5 text-rose-600">*</span> : null}
      </label>
      {children}
      {error ? (
        <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">{error}</p>
      ) : hint ? (
        <p className="text-[11px] text-fg-muted">{hint}</p>
      ) : null}
    </div>
  );
}
