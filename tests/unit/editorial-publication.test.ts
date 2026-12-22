import { describe, expect, it } from 'vitest';
import { resolvePublishedAt } from '@/lib/editorial/publication';

const now = new Date('2026-12-22T08:00:00.000Z');
const originalDate = new Date('2026-11-01T03:00:00.000Z');
const schedule = new Date('2026-12-30T02:00:00.000Z');

describe('resolvePublishedAt', () => {
  it('keeps the original date when re-saving an already published post', () => {
    expect(
      resolvePublishedAt({
        nextStatus: 'published',
        scheduledDate: null,
        previous: { status: 'published', publishedAt: originalDate },
        now,
      }),
    ).toEqual(originalDate);
  });

  it('stamps now when publishing a new post or a post that was not published', () => {
    expect(
      resolvePublishedAt({ nextStatus: 'published', scheduledDate: null, previous: null, now }),
    ).toEqual(now);
    expect(
      resolvePublishedAt({
        nextStatus: 'published',
        scheduledDate: null,
        previous: { status: 'scheduled', publishedAt: schedule },
        now,
      }),
    ).toEqual(now);
  });

  it('uses the schedule date for scheduled posts and clears it otherwise', () => {
    expect(
      resolvePublishedAt({ nextStatus: 'scheduled', scheduledDate: schedule, previous: null, now }),
    ).toEqual(schedule);
    expect(
      resolvePublishedAt({ nextStatus: 'scheduled', scheduledDate: null, previous: null, now }),
    ).toBeNull();
    expect(
      resolvePublishedAt({
        nextStatus: 'draft',
        scheduledDate: null,
        previous: { status: 'published', publishedAt: originalDate },
        now,
      }),
    ).toBeNull();
  });
});
