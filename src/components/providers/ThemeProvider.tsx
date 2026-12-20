'use client';

import { MotionConfig } from 'motion/react';
import { ThemeProvider as NextThemesProvider } from 'next-themes';
import { Toaster } from 'sonner';
import { TypographyProvider } from './TypographyProvider';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="light"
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
