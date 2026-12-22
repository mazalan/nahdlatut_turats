import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { KitabPrintStudioClient } from '@/components/features/maktabah/KitabPrintStudioClient';
import { resolveEditionForBook } from '@/lib/maktabah/editions';
import { getBookWithReaderPage } from '@/lib/maktabah/reader-service';

export const dynamic = 'force-dynamic';

interface PrintPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ v?: string; ed?: string }>;
}

export async function generateMetadata({ params }: PrintPageProps): Promise<Metadata> {
  const { slug } = await params;
  const payload = await getBookWithReaderPage(slug, 1, 1);
  return {
    title: payload ? `Cetak PDF: ${payload.book.titleAr}` : 'Cetak PDF Kitab',
    robots: { index: false, follow: false },
  };
}

export default async function KitabPrintPage({ params, searchParams }: PrintPageProps) {
  const { slug } = await params;
  const sp = await searchParams;
  const volNum = Math.max(1, Number(sp.v ?? 1) || 1);
  const payload = await getBookWithReaderPage(slug, 1, volNum, sp.ed);
  if (!payload) notFound();

  const editionCode = resolveEditionForBook(payload.book, sp.ed);

  return (
    <KitabPrintStudioClient
      payload={payload}
      editionCode={editionCode}
      volumeNumber={volNum}
    />
  );
}
