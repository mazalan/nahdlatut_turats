import { Suspense } from 'react';
import type { Metadata, Viewport } from 'next';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { Amiri, Cormorant_Garamond, Inter, Newsreader, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { NavigationLoader } from '@/components/layout/NavigationLoader';
import { QueryProvider } from '@/components/providers/QueryProvider';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { getSiteSettings } from '@/lib/dal/settings';
import { buildCanonicalUrl } from '@/lib/format';

const newsreader = Newsreader({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-newsreader',
  display: 'swap',
});

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-cormorant',
  display: 'swap',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const amiri = Amiri({
  subsets: ['arabic', 'latin'],
  weight: ['400', '700'],
  variable: '--font-amiri',
  display: 'swap',
});

const TYPOGRAPHY_BOOT_SCRIPT =
  "try{var f=localStorage.getItem('nt-font-preset');if(f==='modern'||f==='classic'){document.documentElement.setAttribute('data-font',f);}var s=localStorage.getItem('nt-font-size');if(s==='normal'||s==='comfortable'||s==='large'){document.documentElement.setAttribute('data-font-size',s);}}catch(e){}";

export const viewport: Viewport = {
  themeColor: '#0C3B2E',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  metadataBase: new URL(buildCanonicalUrl('/')),
  title: {
    default: 'Nahdlatut Turats — Pusat Khazanah & Manuskrip Ulama Nusantara',
    template: '%s | Nahdlatut Turats',
  },
  description:
    'Portal digitalisasi, inventarisasi kodikologis, direktori ulama Nusantara, jaringan sanad, dan kajian turats klasik.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Nahdlatut Turats',
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    siteName: 'Nahdlatut Turats',
    title: 'Nahdlatut Turats — Khazanah & Manuskrip Ulama Nusantara',
    description:
      'Menghubungkan sanad dan merawat khazanah keilmuan ulama Nusantara dari abad ke-16 hingga kontemporer.',
    images: [{ url: '/images/hero-manuscript.jpg', width: 1280, height: 720 }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Nahdlatut Turats — Khazanah & Manuskrip Ulama Nusantara',
    images: ['/images/hero-manuscript.jpg'],
  },
  alternates: { canonical: '/' },
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const siteSettings = await getSiteSettings();
  const defaultFont = siteSettings.appearance.defaultFontPreset;
  const defaultFontSize = siteSettings.appearance.defaultFontSize;

  return (
    <html
      lang="id"
      data-font={defaultFont}
      data-font-size={defaultFontSize}
      suppressHydrationWarning
      className={`${newsreader.variable} ${cormorant.variable} ${jakarta.variable} ${inter.variable} ${amiri.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: TYPOGRAPHY_BOOT_SCRIPT }} />
      </head>
      <body className="font-sans antialiased transition-colors duration-200">
        <NuqsAdapter>
          <ThemeProvider
            defaultTheme={siteSettings.appearance.defaultTheme}
            defaultFontPreset={defaultFont}
            defaultFontSize={defaultFontSize}
          >
            <QueryProvider>
              <Suspense fallback={null}>
                <NavigationLoader />
              </Suspense>
              <SiteHeader />
              {children}
              <SiteFooter settings={siteSettings.general} />
              <MobileBottomNav />
            </QueryProvider>
          </ThemeProvider>
        </NuqsAdapter>
      </body>
    </html>
  );
}
