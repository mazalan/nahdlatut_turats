import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Nahdlatut Turats — Khazanah & Manuskrip Ulama Nusantara',
    short_name: 'Nahdlatut Turats',
    description:
      'Portal digitalisasi, inventarisasi kodikologis, direktori ulama, dan kajian turats Nusantara.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F8F3E6',
    theme_color: '#0C3B2E',
    lang: 'id',
    icons: [
      {
        src: '/images/portrait-ulama-1.jpg',
        sizes: '512x512',
        type: 'image/jpeg',
      },
    ],
  };
}
