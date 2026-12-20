interface OrnamentColors {
  paperText: string;
  paperMuted: string;
  matanText: string;
  rule: string;
}

/**
 * Centered Basmalah calligraphic header for opening pages of chapters & books.
 */
export function BasmalahHeader({
  text,
  fontSize,
  colors,
}: {
  text: string;
  fontSize: number;
  colors: OrnamentColors;
}) {
  return (
    <div className="my-2 flex flex-col items-center justify-center text-center">
      <p
        style={{ fontSize: `${Math.round(fontSize * 1.22)}px` }}
        className={`font-arab font-bold leading-[1.85] tracking-wide ${colors.matanText}`}
      >
        {text}
      </p>
      <svg
        aria-hidden="true"
        viewBox="0 0 180 12"
        className="mt-0.5 h-2.5 w-36 text-[#b89242] opacity-75"
        fill="none"
      >
        <path d="M8 6H74M106 6H172" stroke="currentColor" strokeWidth="1" />
        <path d="M90 1L95 6L90 11L85 6L90 1Z" fill="currentColor" fillOpacity="0.45" stroke="currentColor" strokeWidth="0.9" />
      </svg>
    </div>
  );
}

/**
 * Ornamental Islamic SVG Zukhruf cartouche for `level 1` chapter headings (`كتاب ...`, `مقدمة`).
 */
export function ChapterCartouche({
  title,
  fontSize,
  colors,
}: {
  title: string;
  fontSize: number;
  colors: OrnamentColors;
}) {
  return (
    <div className="relative my-4 flex w-full items-center justify-center px-2">
      <div className="relative flex w-full max-w-[96%] items-center justify-center border-y-2 border-double border-[#b89242]/65 bg-[#b89242]/[0.06] px-8 py-3 text-center">
        {/* Right SVG Zukhruf Finial */}
        <svg
          aria-hidden="true"
          viewBox="0 0 28 52"
          className="pointer-events-none absolute right-1 h-10 w-5 text-[#b89242] opacity-85"
          fill="none"
        >
          <path
            d="M24 2C14 8 6 16 4 26C6 36 14 44 24 50"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <path
            d="M19 10C13 15 10 20 9 26C10 32 13 37 19 42"
            stroke="currentColor"
            strokeWidth="0.85"
            opacity="0.7"
          />
          <circle cx="15" cy="26" r="2.2" fill="currentColor" />
        </svg>

        <h2
          style={{ fontSize: `${Math.round(fontSize * 1.24)}px` }}
          className={`font-arab px-3 text-center font-bold leading-[1.65] ${colors.matanText}`}
        >
          {title}
        </h2>

        {/* Left SVG Zukhruf Finial */}
        <svg
          aria-hidden="true"
          viewBox="0 0 28 52"
          className="pointer-events-none absolute left-1 h-10 w-5 -scale-x-100 text-[#b89242] opacity-85"
          fill="none"
        >
          <path
            d="M24 2C14 8 6 16 4 26C6 36 14 44 24 50"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <path
            d="M19 10C13 15 10 20 9 26C10 32 13 37 19 42"
            stroke="currentColor"
            strokeWidth="0.85"
            opacity="0.7"
          />
          <circle cx="15" cy="26" r="2.2" fill="currentColor" />
        </svg>
      </div>
    </div>
  );
}

/**
 * Refined gold-accented sub-chapter / fasal heading (`level 2–3`).
 */
export function SectionHeading({
  title,
  fontSize,
  colors,
}: {
  title: string;
  fontSize: number;
  colors: OrnamentColors;
}) {
  return (
    <h3
      style={{ fontSize: `${Math.round(fontSize * 1.1)}px` }}
      className={`font-arab my-2.5 flex items-center gap-2 border-r-[3px] border-[#c29642] pr-3 font-bold leading-[1.7] ${colors.matanText}`}
    >
      <span aria-hidden="true" className="text-[0.72em] text-[#b89242]">
        ◆
      </span>
      <span>{title}</span>
    </h3>
  );
}

/**
 * Full-page vertically centered ornamental divider frame for title-only pages
 * (e.g., Turath 37648 p.2 `فضل العلم والعلماء`).
 */
export function ChapterDividerPage({
  title,
  subtitle,
  fontSize,
  colors,
}: {
  title: string;
  subtitle?: string;
  fontSize: number;
  colors: OrnamentColors;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center py-6">
      <div
        className={`relative flex w-full max-w-[92%] flex-col items-center justify-center border-4 border-double px-6 py-10 text-center sm:px-10 sm:py-14 ${colors.rule}`}
      >
        {/* Top corner SVG rosette */}
        <svg
          aria-hidden="true"
          viewBox="0 0 180 28"
          className="mb-5 h-6 w-40 text-[#b89242] opacity-85"
          fill="none"
        >
          <path d="M6 14H66M114 14H174" stroke="currentColor" strokeWidth="1" />
          <path
            d="M90 2L96 9L106 14L96 19L90 26L84 19L74 14L84 9L90 2Z"
            stroke="currentColor"
            strokeWidth="1.2"
            fill="currentColor"
            fillOpacity="0.16"
          />
          <circle cx="90" cy="14" r="2.6" fill="currentColor" />
        </svg>

        {subtitle ? (
          <p
            style={{ fontSize: `${Math.round(fontSize * 1.1)}px` }}
            className={`font-arab mb-3 font-semibold opacity-85 ${colors.paperMuted}`}
          >
            {subtitle}
          </p>
        ) : null}

        <h2
          style={{ fontSize: `${Math.max(24, Math.round(fontSize * 1.62))}px` }}
          className={`font-arab font-bold leading-[1.68] ${colors.matanText}`}
        >
          {title}
        </h2>

        {/* Bottom corner SVG rosette */}
        <svg
          aria-hidden="true"
          viewBox="0 0 180 28"
          className="mt-5 h-6 w-40 text-[#b89242] opacity-85"
          fill="none"
        >
          <path d="M6 14H66M114 14H174" stroke="currentColor" strokeWidth="1" />
          <path
            d="M90 2L96 9L106 14L96 19L90 26L84 19L74 14L84 9L90 2Z"
            stroke="currentColor"
            strokeWidth="1.2"
            fill="currentColor"
            fillOpacity="0.16"
          />
          <circle cx="90" cy="14" r="2.6" fill="currentColor" />
        </svg>
      </div>
    </div>
  );
}
