import { notFound } from 'next/navigation';
import { PageEditorClient } from '@/components/features/PageEditorClient';
import { getAdminPageById } from '@/lib/dal/cms';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EditAdminPageRoute({ params }: PageProps) {
  const { id } = await params;
  const page = await getAdminPageById(id);
  if (!page) {
    notFound();
  }
  return <PageEditorClient initialPage={page} />;
}
