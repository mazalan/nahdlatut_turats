import { PostEditorClient } from '@/components/features/PostEditorClient';
import { getAdminCategories } from '@/lib/dal/cms';

export const dynamic = 'force-dynamic';

export default async function NewAdminPostPage() {
  const { categories } = await getAdminCategories();
  return <PostEditorClient categories={categories} />;
}
