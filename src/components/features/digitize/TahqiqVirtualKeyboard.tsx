'use client';

import { X } from 'lucide-react';

const ARABIC_ROWS: readonly (readonly string[])[] = [
  ['ض', 'ص', 'ث', 'ق', 'ف', 'غ', 'ع', 'ه', 'خ', 'ح', 'ج', 'د'],
  ['ش', 'س', 'ي', 'ب', 'ل', 'ا', 'ت', 'ن', 'م', 'ك', 'ط', 'ذ'],
  ['ئ', 'ء', 'ؤ', 'ر', 'لا', 'ى', 'ة', 'و', 'ز', 'ظ', 'أ', 'إ'],
];

const PEGON_JAWI_KEYS = ['چ', 'ڠ', 'ڤ', 'گ', 'ڽ', 'ۏ', 'ࢴ', 'ݢ', 'آ', 'ٱ'] as const;
const HARAKAT_KEYS = ['َ', 'ِ', 'ُ', 'ْ', 'ّ', 'ً', 'ٍ', 'ٌ', 'ٰ'] as const;
const PHILOLOGY_KEYS = [
  { label: '﴿ ﴾', insert: '﴿ ﴾' },
  { label: '« »', insert: '« »' },
  { label: '[بياض]', insert: '[بياض]' },
  { label: '[كذا]', insert: '[كذا]' },
  { label: 'اهـ', insert: 'اهـ' },
  { label: '،', insert: '، ' },
  { label: '؛', insert: '؛ ' },
  { label: '؟', insert: '؟' },
] as const;

interface TahqiqVirtualKeyboardProps {
  onInsert: (text: string) => void;
  onClose: () => void;
}

export function TahqiqVirtualKeyboard({ onInsert, onClose }: TahqiqVirtualKeyboardProps) {
  return (
    <div
      dir="rtl"
      className="fixed right-4 bottom-4 z-50 w-[min(520px,calc(100vw-24px))] rounded-2xl border border-line bg-surface/97 p-3 shadow-2xl backdrop-blur-lg"
    >
      <div className="mb-2 flex items-center justify-between border-b border-line pb-1.5" dir="ltr">
        <span className="text-[11px] font-bold tracking-wider text-accent-gold uppercase">
          Keyboard Arab · Pegon · Jawi &amp; Simbol Tahqiq
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup keyboard virtual"
          className="inline-flex h-6 w-6 items-center justify-center rounded-md text-fg-muted hover:bg-surface-elevated hover:text-fg"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Pegon / Jawi + Harakat Highlight Strip */}
      <div className="mb-2 flex flex-wrap gap-1 rounded-xl bg-brand-soft/60 p-1.5">
        {PEGON_JAWI_KEYS.map((ch) => (
          <button
            key={ch}
            type="button"
            onClick={() => onInsert(ch)}
            className="font-arab inline-flex h-8 min-w-[32px] cursor-pointer items-center justify-center rounded-lg border border-brand/25 bg-surface px-1.5 text-base font-bold text-brand transition hover:bg-brand hover:text-brand-fg"
          >
            {ch}
          </button>
        ))}
        <span className="mx-1 w-px self-stretch bg-line" />
        {HARAKAT_KEYS.map((h) => (
          <button
            key={h}
            type="button"
            onClick={() => onInsert(h)}
            className="font-arab inline-flex h-8 min-w-[28px] cursor-pointer items-center justify-center rounded-lg border border-gold-400/40 bg-accent-gold-soft/55 px-1 text-base font-bold text-fg transition hover:bg-gold-500 hover:text-emerald-950"
          >
            {'ـ' + h}
          </button>
        ))}
      </div>

      {/* Main Arabic Rows */}
      <div className="space-y-1">
        {ARABIC_ROWS.map((row, rIdx) => (
          <div key={rIdx} className="grid grid-cols-12 gap-1">
            {row.map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => onInsert(ch)}
                className="font-arab inline-flex h-8 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface-soft text-[15px] font-medium text-fg transition hover:border-brand hover:bg-brand-soft"
              >
                {ch}
              </button>
            ))}
          </div>
        ))}
      </div>

      {/* Philological Symbols Strip */}
      <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-line pt-2">
        {PHILOLOGY_KEYS.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onInsert(item.insert)}
            className="font-arab cursor-pointer rounded-lg border border-line bg-surface-elevated px-2 py-1 text-xs font-semibold text-fg transition hover:border-gold-400"
          >
            {item.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onInsert(' ')}
          className="mr-auto cursor-pointer rounded-lg border border-line bg-surface-soft px-4 py-1 text-[11px] font-semibold text-fg-muted hover:text-fg"
        >
          Spasi
        </button>
      </div>
    </div>
  );
}
