import { notFound } from 'next/navigation';
import { UlamaEditorClient } from '@/components/features/UlamaEditorClient';
import { getAdminUlamaDetail, getAdminUlamaOptions } from '@/lib/dal/ulama';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EditAdminUlamaPage({ params }: PageProps) {
  const { id } = await params;
  const [detail, options] = await Promise.all([
    getAdminUlamaDetail(id),
    getAdminUlamaOptions(),
  ]);
  if (!detail) {
    notFound();
  }
  return <UlamaEditorClient initialUlama={detail} ulamaOptions={options} />;
}
