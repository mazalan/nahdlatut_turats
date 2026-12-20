import type { CoverTheme } from '@/lib/maktabah/categories';
import { hasDistinctLatinTitle, isArabicDominant } from '@/lib/maktabah/info-parser';

const THEME_PALETTE: Readonly<
  Record<CoverTheme, { bg: string; spine: string; foil: string; text: string; accent: string }>
> = {
  emerald: {
    bg: 'linear-gradient(155deg, #114b3a 0%, #092c22 68%, #051c15 100%)',
    spine: 'rgba(0,0,0,0.34)',
    foil: '#e0be73',
    text: '#fcf6e8',
    accent: '#c29642',
  },
  maroon: {
    bg: 'linear-gradient(155deg, #642129 0%, #3f1318 68%, #260a0d 100%)',
    spine: 'rgba(0,0,0,0.36)',
    foil: '#e6c884',
    text: '#fdf5ea',
    accent: '#c99b49',
  },
  navy: {
    bg: 'linear-gradient(155deg, #1c3556 0%, #112138 68%, #091322 100%)',
    spine: 'rgba(0,0,0,0.38)',
    foil: '#e2c580',
    text: '#f7f3ea',
    accent: '#bfa052',
  },
  leather: {
    bg: 'linear-gradient(155deg, #5e3d24 0%, #3c2515 68%, #24150b 100%)',
    spine: 'rgba(0,0,0,0.38)',
    foil: '#e8ca85',
    text: '#fdf4e4',
    accent: '#c89b44',
  },
  gold: {
    bg: 'linear-gradient(155deg, #73541d 0%, #4b3511 68%, #2d1f09 100%)',
    spine: 'rgba(0,0,0,0.36)',
    foil: '#f5dfa6',
    text: '#fffaf0',
    accent: '#e2be6c',
  },
};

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
  const palette = THEME_PALETTE[theme];
  const showLatinSubtitle = !compact && hasDistinctLatinTitle(titleAr, titleLatin);
  const displayAuthor =
    authorNameAr && isArabicDominant(authorNameAr) ? authorNameAr : authorNameLatin;
  const authorIsArabic = isArabicDominant(displayAuthor);

  return (
    <div
      style={{ backgroundImage: palette.bg }}
      className={`relative flex w-full flex-col justify-between overflow-hidden rounded-r-xl rounded-l-[4px] border border-black/20 text-center shadow-[0_14px_28px_-10px_rgba(7,38,29,0.45)] transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_20px_34px_-12px_rgba(7,38,29,0.55)] ${
        compact ? 'aspect-[3/4] p-3.5' : 'aspect-[3/4.15] p-5'
      }`}
    >
      {/* Hardcover spine crease */}
      <span
        aria-hidden="true"
        style={{ backgroundColor: palette.spine }}
        className="pointer-events-none absolute inset-y-0 left-0 w-3 border-r border-white/10"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-3.5 w-px bg-white/10"
      />

      {/* Gold foil inner frame */}
      <div
        aria-hidden="true"
        style={{ borderColor: palette.foil }}
        className="pointer-events-none absolute inset-2.5 rounded-sm border opacity-55"
      />
      <div
        aria-hidden="true"
        style={{ borderColor: palette.foil }}
        className="pointer-events-none absolute inset-3.5 rounded-xs border border-dashed opacity-30"
      />

      {/* Subtle corner rosette */}
      <svg
        aria-hidden="true"
        viewBox="0 0 120 24"
        className="relative z-10 mx-auto h-4 w-24 opacity-80"
        fill="none"
      >
        <path d="M4 12H44M76 12H116" stroke={palette.foil} strokeWidth="0.9" />
        <path
          d="M60 3L64 9L70 12L64 15L60 21L56 15L50 12L56 9L60 3Z"
          stroke={palette.foil}
          strokeWidth="1"
          fill={palette.accent}
          fillOpacity="0.35"
        />
      </svg>

      {/* Title medallion */}
      <div className="relative z-10 my-auto flex flex-col items-center justify-center px-2">
        <span
          style={{ color: palette.foil }}
          className="mb-2 text-[9.5px] font-semibold uppercase tracking-[0.16em] opacity-90"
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

      {/* Author plate (enlarged & high contrast for clear Arabic & Latin readability) */}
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
