import type { PostStatus } from '@/lib/rbac';

export interface PublishedAtInput {
  nextStatus: PostStatus;
  scheduledDate: Date | null;
  /** The stored post before this save, or null when creating a new post. */
  previous: { status: PostStatus; publishedAt: Date | null } | null;
  now: Date;
}

/**
 * Decides `posts.published_at` for a save.
 *
 * Re-saving an already published post keeps its original publication date, so edits do
 * not reorder listings or change the date search engines index; changes are reflected in
 * `updated_at`. Every other transition keeps the previous rules: publishing now stamps
 * `now`, scheduling uses the schedule date, and non-public statuses clear the date.
 */
export function resolvePublishedAt(input: PublishedAtInput): Date | null {
  if (input.nextStatus === 'published') {
    const wasPublished = input.previous?.status === 'published';
    return wasPublished && input.previous?.publishedAt ? input.previous.publishedAt : input.now;
  }
  if (input.nextStatus === 'scheduled') {
    return input.scheduledDate;
  }
  return null;
}
