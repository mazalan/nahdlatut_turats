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

export function TypographyProvider({
  children,
  defaultFontPreset = 'classic',
  defaultFontSize = 'comfortable',
}: {
  children: React.ReactNode;
  defaultFontPreset?: FontPreset;
  defaultFontSize?: FontSizeScale;
}) {
  const [fontPreset, setFontPresetState] = useState<FontPreset>(defaultFontPreset);
  const [fontSize, setFontSizeState] = useState<FontSizeScale>(defaultFontSize);

  useEffect(() => {
    let nextFont: FontPreset = defaultFontPreset;
    let nextSize: FontSizeScale = defaultFontSize;
    try {
      const storedFont = window.localStorage.getItem(STORAGE_FONT_KEY);
      if (storedFont === 'modern' || storedFont === 'classic') nextFont = storedFont;
      const storedSize = window.localStorage.getItem(STORAGE_SIZE_KEY);
      if (storedSize === 'normal' || storedSize === 'comfortable' || storedSize === 'large') {
        nextSize = storedSize;
      }
    } catch {
      // Ignore storage access errors in restricted browsing contexts.
    }
    document.documentElement.setAttribute('data-font', nextFont);
    document.documentElement.setAttribute('data-font-size', nextSize);
    const id = window.requestAnimationFrame(() => {
      setFontPresetState(nextFont);
      setFontSizeState(nextSize);
    });
    return () => window.cancelAnimationFrame(id);
  }, [defaultFontPreset, defaultFontSize]);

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
