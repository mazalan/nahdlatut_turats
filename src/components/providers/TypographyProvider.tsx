'use client';

import { createContext, useContext, useEffect, useState } from 'react';

export type FontPreset = 'classic' | 'modern';
export type FontSizeScale = 'normal' | 'comfortable' | 'large';

const STORAGE_FONT_KEY = 'nt-font-preset';
const STORAGE_SIZE_KEY = 'nt-font-size';

interface TypographyContextValue {
  fontPreset: FontPreset;
  fontSize: FontSizeScale;
  setFontPreset: (preset: FontPreset) => void;
  setFontSize: (scale: FontSizeScale) => void;
}

const TypographyContext = createContext<TypographyContextValue>({
  fontPreset: 'classic',
  fontSize: 'comfortable',
  setFontPreset: () => undefined,
  setFontSize: () => undefined,
});

function readStoredFont(): FontPreset {
  if (typeof window === 'undefined') return 'classic';
  try {
    return window.localStorage.getItem(STORAGE_FONT_KEY) === 'modern' ? 'modern' : 'classic';
  } catch {
    return 'classic';
  }
}

function readStoredSize(): FontSizeScale {
  if (typeof window === 'undefined') return 'comfortable';
  try {
    const val = window.localStorage.getItem(STORAGE_SIZE_KEY);
    if (val === 'normal' || val === 'large' || val === 'comfortable') return val;
    return 'comfortable';
  } catch {
    return 'comfortable';
  }
}

export function TypographyProvider({ children }: { children: React.ReactNode }) {
  const [fontPreset, setFontPresetState] = useState<FontPreset>('classic');
  const [fontSize, setFontSizeState] = useState<FontSizeScale>('comfortable');

  useEffect(() => {
    const nextFont = readStoredFont();
    const nextSize = readStoredSize();
    document.documentElement.setAttribute('data-font', nextFont);
    document.documentElement.setAttribute('data-font-size', nextSize);
    // Sync client React state once after hydration to match persisted DOM attributes.
    const id = window.requestAnimationFrame(() => {
      setFontPresetState(nextFont);
      setFontSizeState(nextSize);
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  function setFontPreset(preset: FontPreset): void {
    setFontPresetState(preset);
    document.documentElement.setAttribute('data-font', preset);
    try {
      window.localStorage.setItem(STORAGE_FONT_KEY, preset);
    } catch {
      // Ignore storage quota errors in restricted browsing contexts.
    }
  }

  function setFontSize(scale: FontSizeScale): void {
    setFontSizeState(scale);
    document.documentElement.setAttribute('data-font-size', scale);
    try {
      window.localStorage.setItem(STORAGE_SIZE_KEY, scale);
    } catch {
      // Ignore storage quota errors.
    }
  }

  return (
    <TypographyContext.Provider value={{ fontPreset, fontSize, setFontPreset, setFontSize }}>
      {children}
    </TypographyContext.Provider>
  );
}

export function useTypography(): TypographyContextValue {
  return useContext(TypographyContext);
}
