'use client';

import { MotionConfig } from 'motion/react';
import { ThemeProvider as NextThemesProvider } from 'next-themes';
import { Toaster } from 'sonner';
import { TypographyProvider, type FontPreset, type FontSizeScale } from './TypographyProvider';

export function ThemeProvider({
  children,
  defaultTheme = 'light',
  defaultFontPreset = 'classic',
  defaultFontSize = 'comfortable',
}: {
  children: React.ReactNode;
  defaultTheme?: 'light' | 'white' | 'dark' | 'system';
  defaultFontPreset?: FontPreset;
  defaultFontSize?: FontSizeScale;
}) {
  return (
    <NextThemesProvider
      attribute="class"
      themes={['light', 'white', 'dark', 'system']}
      defaultTheme={defaultTheme}
      enableSystem
      enableColorScheme={false}
      disableTransitionOnChange={false}
    >
      <TypographyProvider
        defaultFontPreset={defaultFontPreset}
        defaultFontSize={defaultFontSize}
      >
        <MotionConfig reducedMotion="user">
          {children}
          <Toaster
            richColors
            closeButton
            position="top-right"
            toastOptions={{
              className: 'font-sans text-xs',
            }}
          />
        </MotionConfig>
      </TypographyProvider>
    </NextThemesProvider>
  );
}
