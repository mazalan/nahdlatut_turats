import { AdminMaktabahClient } from '@/components/features/AdminMaktabahClient';
import { getMaktabahCatalog } from '@/lib/maktabah/reader-service';

export const dynamic = 'force-dynamic';

export default async function AdminMaktabahPage() {
  const { source, categories, books } = await getMaktabahCatalog();
  return <AdminMaktabahClient source={source} categories={categories} books={books} />;
}
