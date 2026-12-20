'use client';

import { MotionConfig } from 'motion/react';
import { ThemeProvider as NextThemesProvider } from 'next-themes';
import { Toaster } from 'sonner';
import { TypographyProvider } from './TypographyProvider';

export function ThemeProvider({
  children,
  defaultTheme = 'light',
}: {
  children: React.ReactNode;
  defaultTheme?: 'light' | 'white' | 'dark' | 'system';
}) {
  return (
    <NextThemesProvider
      attribute="class"
      themes={['light', 'white', 'dark', 'system']}
      defaultTheme={defaultTheme}
      enableSystem
      disableTransitionOnChange={false}
    >
      <TypographyProvider>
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
