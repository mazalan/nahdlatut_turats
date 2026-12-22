import type { CoverTheme } from '@/lib/maktabah/categories';
import { hasDistinctLatinTitle, isArabicDominant } from '@/lib/maktabah/info-parser';

type CoverPalette = { bg: string; spine: string; foil: string; text: string; accent: string };

const THEME_PALETTE: Readonly<Record<CoverTheme, CoverPalette>> = {
  emerald: {
    bg: 'linear-gradient(155deg, #135440 0%, #093025 65%, #041b14 100%)',
    spine: 'rgba(0,0,0,0.34)',
    foil: '#e4c47a',
    text: '#fcf6e8',
    accent: '#c29642',
  },
  maroon: {
    bg: 'linear-gradient(155deg, #6d222c 0%, #431319 65%, #260a0d 100%)',
    spine: 'rgba(0,0,0,0.36)',
    foil: '#e9cb87',
    text: '#fdf5ea',
    accent: '#c99b49',
  },
  navy: {
    bg: 'linear-gradient(155deg, #1f3c61 0%, #12243c 65%, #091322 100%)',
    spine: 'rgba(0,0,0,0.38)',
    foil: '#e2c580',
    text: '#f7f3ea',
    accent: '#bfa052',
  },
  leather: {
    bg: 'linear-gradient(155deg, #664226 0%, #402716 65%, #24150b 100%)',
    spine: 'rgba(0,0,0,0.38)',
    foil: '#e8ca85',
    text: '#fdf4e4',
    accent: '#c89b44',
  },
  gold: {
    bg: 'linear-gradient(155deg, #7c5b1e 0%, #4f3812 65%, #2d1f09 100%)',
    spine: 'rgba(0,0,0,0.36)',
    foil: '#f5dfa6',
    text: '#fffaf0',
    accent: '#e2be6c',
  },
};

const EXTRA_PALETTES: readonly CoverPalette[] = [
  {
    bg: 'linear-gradient(155deg, #1c4e56 0%, #0e2e33 65%, #07191c 100%)', // Deep Teal
    spine: 'rgba(0,0,0,0.36)',
    foil: '#e2c580',
    text: '#f6faf9',
    accent: '#c4a259',
  },
  {
    bg: 'linear-gradient(155deg, #47284b 0%, #2a172d 65%, #170b1a 100%)', // Royal Plum
    spine: 'rgba(0,0,0,0.38)',
    foil: '#e7ca88',
    text: '#fbf5fc',
    accent: '#cfa451',
  },
  {
    bg: 'linear-gradient(155deg, #354731 0%, #202d1d 65%, #121a10 100%)', // Olive Manuscript
    spine: 'rgba(0,0,0,0.36)',
    foil: '#e5cc88',
    text: '#f8faf4',
    accent: '#c5a454',
  },
];

function stableHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

interface BookCoverProps {
  titleAr: string;
  titleLatin: string;
  authorNameAr?: string;
  authorNameLatin: string;
  categoryLabel: string;
  theme: CoverTheme;
  compact?: boolean;
}

export function BookCover({
  titleAr,
  titleLatin,
  authorNameAr,
  authorNameLatin,
  categoryLabel,
  theme,
  compact = false,
}: BookCoverProps) {
  const hash = stableHash(titleAr + authorNameLatin);
  // 50% use canonical category palette; 50% blend in rich classical jewel bindings so shelves feel alive.
  const palette = hash % 2 === 0 ? THEME_PALETTE[theme] : (EXTRA_PALETTES[hash % EXTRA_PALETTES.length] ?? THEME_PALETTE[theme]);
  const motif = hash % 4; // 0: syamsah medallion, 1: double corner filigree, 2: geometric arch, 3: embossed bands

  const showLatinSubtitle = !compact && hasDistinctLatinTitle(titleAr, titleLatin);
  const displayAuthor =
    authorNameAr && isArabicDominant(authorNameAr) ? authorNameAr : authorNameLatin;
  const authorIsArabic = isArabicDominant(displayAuthor);

  return (
    <div
      style={{ backgroundImage: palette.bg }}
      className={`relative flex w-full flex-col justify-between overflow-hidden rounded-r-xl rounded-l-[4px] border border-black/25 text-center shadow-[0_14px_26px_-12px_rgba(7,38,29,0.48)] transition-transform duration-300 group-hover:scale-[1.02] group-hover:shadow-[0_18px_32px_-12px_rgba(7,38,29,0.58)] ${
        compact ? 'aspect-[3/4] p-3.5' : 'aspect-[3/4.15] p-5'
      }`}
    >
      {/* Hardcover spine crease + cloth texture sheen */}
      <span
        aria-hidden="true"
        style={{ backgroundColor: palette.spine }}
        className="pointer-events-none absolute inset-y-0 left-0 w-3 border-r border-white/12"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-3.5 w-px bg-white/10"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.09),transparent_60%)]"
      />

      {/* Gold foil outer frame */}
      <div
        aria-hidden="true"
        style={{ borderColor: palette.foil }}
        className="pointer-events-none absolute inset-2.5 rounded-sm border opacity-55"
      />

      {/* Varied ornamental binding motifs */}
      {motif === 0 ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 180 240"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.14]"
          fill="none"
        >
          <circle cx="96" cy="120" r="64" stroke={palette.foil} strokeWidth="1" />
          <circle cx="96" cy="120" r="54" stroke={palette.foil} strokeWidth="0.6" strokeDasharray="3 3" />
          <path d="M96 42L108 60L128 60L116 76L122 96L96 86L70 96L76 76L64 60L84 60Z" stroke={palette.foil} strokeWidth="0.8" />
        </svg>
      ) : null}

      {motif === 1 ? (
        <>
          <div
            aria-hidden="true"
            style={{ borderColor: palette.foil }}
            className="pointer-events-none absolute inset-4 rounded-xs border border-double opacity-40"
          />
          <span aria-hidden="true" style={{ borderColor: palette.foil }} className="pointer-events-none absolute top-2.5 right-2.5 h-5 w-5 border-b border-l opacity-70" />
          <span aria-hidden="true" style={{ borderColor: palette.foil }} className="pointer-events-none absolute bottom-2.5 right-2.5 h-5 w-5 border-t border-l opacity-70" />
        </>
      ) : null}

      {motif === 2 ? (
        <div
          aria-hidden="true"
          style={{ borderColor: palette.foil }}
          className="pointer-events-none absolute inset-x-4 top-6 bottom-5 rounded-t-[48px] border opacity-35"
        />
      ) : null}

      {motif === 3 ? (
        <>
          <span aria-hidden="true" style={{ backgroundColor: palette.foil }} className="pointer-events-none absolute top-8 right-2.5 left-3.5 h-px opacity-35" />
          <span aria-hidden="true" style={{ backgroundColor: palette.foil }} className="pointer-events-none absolute right-2.5 bottom-12 left-3.5 h-px opacity-35" />
        </>
      ) : null}

      {/* Top ornamental crest */}
      <svg
        aria-hidden="true"
        viewBox="0 0 120 24"
        className="relative z-10 mx-auto h-4 w-24 opacity-85"
        fill="none"
      >
        <path d="M6 12H44M76 12H114" stroke={palette.foil} strokeWidth="0.9" />
        <path
          d="M60 3L64 9L70 12L64 15L60 21L56 15L50 12L56 9L60 3Z"
          stroke={palette.foil}
          strokeWidth="1"
          fill={palette.accent}
          fillOpacity="0.4"
        />
      </svg>

      {/* Title medallion */}
      <div className="relative z-10 my-auto flex flex-col items-center justify-center px-2">
        <span
          style={{ color: palette.foil }}
          className="mb-2 text-[9.5px] font-semibold tracking-[0.16em] uppercase opacity-90"
        >
          {categoryLabel}
        </span>
        <p
          lang="ar"
          dir="rtl"
          style={{ color: palette.text }}
          className={`font-arab line-clamp-3 font-bold leading-[1.68] drop-shadow-xs ${
            compact ? 'text-base' : 'text-[21px] sm:text-[22px]'
          }`}
        >
          {titleAr}
        </p>
        {showLatinSubtitle ? (
          <p
            style={{ color: palette.foil }}
            className="font-serif mt-2 line-clamp-2 text-[11.5px] opacity-90"
          >
            {titleLatin}
          </p>
        ) : null}
      </div>

      {/* Author plate */}
      <div className="relative z-10 px-2 pt-2">
        <div
          style={{ borderColor: palette.foil }}
          className="mx-auto mb-2 w-14 border-t opacity-55"
        />
        <p
          lang={authorIsArabic ? 'ar' : undefined}
          dir={authorIsArabic ? 'rtl' : undefined}
          style={{ color: palette.text }}
          className={`line-clamp-2 font-semibold opacity-95 ${
            authorIsArabic
              ? compact
                ? 'font-arab text-[12px] leading-[1.5]'
                : 'font-arab text-[13.5px] leading-[1.55]'
              : compact
                ? 'text-[11px] leading-snug'
                : 'text-[12.5px] leading-snug'
          }`}
        >
          {displayAuthor}
        </p>
      </div>
    </div>
  );
}
