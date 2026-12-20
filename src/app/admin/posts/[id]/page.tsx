import { notFound } from 'next/navigation';
import { PostEditorClient } from '@/components/features/PostEditorClient';
import { getAdminCategories, getAdminPostById } from '@/lib/dal/cms';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EditAdminPostPage({ params }: PageProps) {
  const { id } = await params;
  const [{ categories }, post] = await Promise.all([getAdminCategories(), getAdminPostById(id)]);
  if (!post) {
    notFound();
  }
  return <PostEditorClient categories={categories} initialPost={post} />;
}
