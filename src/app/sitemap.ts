import type { MetadataRoute } from 'next';
import { buildCanonicalUrl } from '@/lib/format';

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    '/',
    '/wacana',
    '/ulama',
    '/peta-sanad',
    '/pustaka',
    '/inventaris',
    '/turats-center',
    '/agenda',
    '/store',
    '/tim',
    '/kontributor/daftar',
  ];

  const now = new Date();
  return routes.map((route) => ({
    url: buildCanonicalUrl(route),
    lastModified: now,
    changeFrequency: route === '/' ? 'daily' : 'weekly',
    priority: route === '/' ? 1 : 0.8,
  }));
}
