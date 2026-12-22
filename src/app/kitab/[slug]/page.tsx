import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { WhitePaperReaderClient } from '@/components/features/maktabah/WhitePaperReaderClient';
import { getSessionOrNull } from '@/lib/dal/auth';
import { getBookWithReaderPage } from '@/lib/maktabah/reader-service';
import { buildBreadcrumbJsonLd, serializeJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ p?: string; v?: string }>;
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const sp = await searchParams;
  const pageNum = Math.max(1, Number(sp.p ?? 1) || 1);
  const volNum = Math.max(1, Number(sp.v ?? 1) || 1);
  const payload = await getBookWithReaderPage(slug, pageNum, volNum);

  if (!payload) {
    return { title: 'Kitab Tidak Ditemukan' };
  }

  return {
    title: `${payload.book.titleLatin} — Juz ${volNum} Hlm. ${pageNum}`,
    description: `Baca ${payload.book.titleLatin} karya ${payload.book.authorNameLatin} dengan layout kitab kertas putih modern, Matan, Syarah, Hasyiyah, dan toggle harakat.`,
    alternates: { canonical: `/kitab/${payload.book.slug}` },
  };
}

export default async function KitabReaderPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const sp = await searchParams;
  const pageNum = Math.max(1, Number(sp.p ?? 1) || 1);
  const volNum = Math.max(1, Number(sp.v ?? 1) || 1);

  const [payload, session] = await Promise.all([
    getBookWithReaderPage(slug, pageNum, volNum),
    getSessionOrNull(),
  ]);

  if (!payload) {
    notFound();
  }

  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Maktabah Kitab', path: '/kitab' },
    { name: payload.book.titleLatin, path: `/kitab/${payload.book.slug}` },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumb) }}
      />
      <WhitePaperReaderClient
        payload={payload}
        isAuthenticated={Boolean(session)}
        startAtCover={!sp.p}
      />
    </>
  );
}
