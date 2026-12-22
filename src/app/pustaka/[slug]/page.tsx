import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ManuscriptViewerClient } from '@/components/features/ManuscriptViewerClient';
import { getManuscriptBySlug, MANUSCRIPTS } from '@/lib/data/turats-data';
import { buildBookJsonLd, buildBreadcrumbJsonLd, serializeJsonLd } from '@/lib/seo';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams(): { slug: string }[] {
  return MANUSCRIPTS.map((m) => ({ slug: m.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const manuscript = getManuscriptBySlug(slug);
  if (!manuscript) return { title: 'Manuskrip Tidak Ditemukan' };
  return {
    title: `${manuscript.title} (${manuscript.inventoryCode})`,
    description: manuscript.summary,
    alternates: { canonical: `/pustaka/${manuscript.slug}` },
    openGraph: {
      title: manuscript.title,
      description: manuscript.summary,
      images: [{ url: manuscript.coverImage }],
    },
  };
}

export default async function ManuscriptDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const manuscript = getManuscriptBySlug(slug);
  if (!manuscript) notFound();

  const bookLd = buildBookJsonLd({
    slug: manuscript.slug,
    title: manuscript.title,
    authorName: manuscript.authorName,
    description: manuscript.summary,
    imagePath: manuscript.coverImage,
    pages: manuscript.totalPages,
  });
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: 'Beranda', path: '/' },
    { name: 'Pustaka Digital', path: '/pustaka' },
    { name: manuscript.inventoryCode, path: `/pustaka/${manuscript.slug}` },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd([bookLd, breadcrumbLd]) }}
      />
      <main className="mx-auto max-w-[1320px] px-5 py-7">
        <div className="mb-4 text-xs text-fg-muted">
          <Link href="/" className="hover:text-brand">
            Beranda
          </Link>{' '}
          ›{' '}
          <Link href="/pustaka" className="hover:text-brand">
            Pustaka Digital
          </Link>{' '}
          › <span className="font-semibold text-brand">{manuscript.inventoryCode}</span>
        </div>
        <h1 className="sr-only">{manuscript.title}</h1>
        <ManuscriptViewerClient manuscript={manuscript} />
      </main>
    </>
  );
}
