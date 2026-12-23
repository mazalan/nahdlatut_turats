import type { Metadata } from 'next';
import { after } from 'next/server';
import { notFound } from 'next/navigation';
import { KitabPrintStudioClient } from '@/components/features/maktabah/KitabPrintStudioClient';
import { scheduleBackgroundBookHydration } from '@/lib/maktabah/auto-hydrate';
import { getBookPrintShellData } from '@/lib/maktabah/reader-service';

export const dynamic = 'force-dynamic';

interface PrintPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ v?: string; ed?: string }>;
}

export async function generateMetadata({ params }: PrintPageProps): Promise<Metadata> {
  const { slug } = await params;
  const shell = await getBookPrintShellData(slug, 1);
  return {
    title: shell ? `Cetak PDF: ${shell.book.titleAr}` : 'Cetak PDF Kitab',
    robots: { index: false, follow: false },
  };
}

export default async function KitabPrintPage({ params, searchParams }: PrintPageProps) {
  const { slug } = await params;
  const sp = await searchParams;
  const volNum = Math.max(1, Number(sp.v ?? 1) || 1);
  const shell = await getBookPrintShellData(slug, volNum, sp.ed);
  if (!shell) notFound();

  // Trigger silent full-book completion in the background without delaying the initial shell render!
  if (shell.source === 'database' && shell.book.syncStatus !== 'complete') {
    after(async () => {
      await scheduleBackgroundBookHydration(slug, shell.editionCode, volNum);
    });
  }

  return (
    <KitabPrintStudioClient
      shell={shell}
      editionCode={shell.editionCode}
      volumeNumber={volNum}
    />
  );
}
