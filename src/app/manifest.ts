import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Nahdlatut Turats — Khazanah & Manuskrip Ulama Nusantara',
    short_name: 'Nahdlatut Turats',
    description:
      'Portal digitalisasi, inventarisasi kodikologis, direktori ulama, dan kajian turats Nusantara.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait-primary',
    background_color: '#F8F3E6',
    theme_color: '#0C3B2E',
    lang: 'id',
    categories: ['education', 'books', 'reference'],
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
