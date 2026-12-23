export interface BrandMarkProps {
  className?: string;
  /** Use `'dark'` when rendered on a fixed dark surface (e.g. emerald footer/sidebar/login panel). */
  tone?: 'auto' | 'dark' | 'light';
  alt?: string;
}

export function BrandMark({
  className = 'h-9 w-9',
  tone = 'auto',
  alt = 'Logo Nahdlatut Turats',
}: BrandMarkProps) {
  const frameClass =
    tone === 'dark'
      ? 'bg-white/95 p-0.5 shadow-xs ring-1 ring-gold-400/55'
      : tone === 'light'
        ? 'bg-white p-0.5 shadow-xs ring-1 ring-line'
        : 'bg-white/95 p-0.5 ring-1 ring-line/60 dark:ring-gold-400/45';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl ${frameClass} ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/brand/logo-mark.png"
        alt={alt}
        width={268}
        height={268}
        className="h-full w-full object-contain"
        decoding="async"
      />
    </span>
  );
}

export interface BrandWordmarkProps {
  className?: string;
  imgClassName?: string;
  tone?: 'auto' | 'dark' | 'light';
  alt?: string;
}

export function BrandWordmark({
  className = '',
  imgClassName = 'h-8 sm:h-10',
  tone = 'auto',
  alt = 'Nahdlatut Turats Online',
}: BrandWordmarkProps) {
  const wrapClass =
    tone === 'dark'
      ? 'rounded-xl bg-white/95 px-2.5 py-1 shadow-xs ring-1 ring-gold-400/40'
      : tone === 'light'
        ? ''
        : 'dark:rounded-xl dark:bg-white/95 dark:px-2.5 dark:py-1 dark:shadow-xs dark:ring-1 dark:ring-gold-400/35';

  return (
    <span className={`inline-flex shrink-0 items-center ${wrapClass} ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/brand/logo-wordmark.webp"
        alt={alt}
        width={1187}
        height={265}
        className={`w-auto object-contain ${imgClassName}`}
        decoding="async"
      />
    </span>
  );
}
