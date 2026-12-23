import type { Metadata } from 'next';
import { after } from 'next/server';
import { notFound } from 'next/navigation';
import { WhitePaperReaderClient } from '@/components/features/maktabah/WhitePaperReaderClient';
import { getSessionOrNull } from '@/lib/dal/auth';
import { getUserBookReaderState } from '@/lib/dal/maktabah-library';
import { scheduleBackgroundBookHydration } from '@/lib/maktabah/auto-hydrate';
import { getBookWithReaderPage } from '@/lib/maktabah/reader-service';
import { buildBreadcrumbJsonLd, serializeJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ p?: string; v?: string; ed?: string; q?: string }>;
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const sp = await searchParams;
  const pageNum = Math.max(1, Number(sp.p ?? 1) || 1);
  const volNum = Math.max(1, Number(sp.v ?? 1) || 1);
  const payload = await getBookWithReaderPage(slug, pageNum, volNum, sp.ed);

  if (!payload) {
    return { title: 'Kitab Tidak Ditemukan' };
  }

  return {
    title: `${payload.book.titleAr} — ${payload.book.authorNameAr}`,
    description: `Baca kitab ${payload.book.titleLatin} (${payload.book.titleAr}) karya ${payload.book.authorNameLatin} — disiplin ${payload.book.categoryNameId}, ${payload.book.totalVolumes} jilid, ${payload.book.totalPages} halaman. Dilengkapi Fihris Arab RTL dan toggle harakat.`,
    alternates: { canonical: `/kitab/${payload.book.slug}` },
    openGraph: {
      title: `${payload.book.titleAr} — ${payload.book.authorNameAr}`,
      description: `Baca kitab ${payload.book.titleLatin} karya ${payload.book.authorNameLatin} di Maktabah Digital Nahdlatut Turats.`,
      type: 'book',
    },
  };
}

export default async function KitabReaderPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const sp = await searchParams;
  const pageNum = Math.max(1, Number(sp.p ?? 1) || 1);
  const volNum = Math.max(1, Number(sp.v ?? 1) || 1);

  const [payload, session] = await Promise.all([
    getBookWithReaderPage(slug, pageNum, volNum, sp.ed),
    getSessionOrNull(),
  ]);

  if (!payload) {
    notFound();
  }

  const initialReaderState = session
    ? await getUserBookReaderState(session.userId, payload.book.id).catch(() => null)
    : null;

  // Automatically detect & quietly download remaining pages of this book in the background
  // AFTER the response is sent (zero impact on reader speed / TTFB!).
  if (payload.source === 'database' && payload.book.syncStatus !== 'complete') {
    const hydrateEdition = payload.editionCode;
    after(async () => {
      await scheduleBackgroundBookHydration(slug, hydrateEdition, volNum);
    });
  }

  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Maktabah Kitab', path: '/kitab' },
    { name: payload.book.titleLatin, path: `/kitab/${payload.book.slug}` },
  ]);

  const bookJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Book',
    name: payload.book.titleAr,
    alternateName: payload.book.titleLatin,
    inLanguage: 'ar',
    numberOfPages: payload.book.totalPages,
    bookFormat: 'https://schema.org/EBook',
    genre: payload.book.categoryNameId,
    author: {
      '@type': 'Person',
      name: payload.book.authorNameAr,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumb) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(bookJsonLd) }}
      />
      <WhitePaperReaderClient
        payload={payload}
        isAuthenticated={Boolean(session)}
        initialReaderState={initialReaderState}
        initialSearchQuery={sp.q?.trim() ?? ''}
        startAtCover={!sp.p}
      />
    </>
  );
}
