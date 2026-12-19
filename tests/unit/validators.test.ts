import { describe, expect, it } from 'vitest';
import {
  contributorApplicationSchema,
  paginationSchema,
  postDraftSchema,
  uploadMetadataSchema,
} from '@/lib/validators';

describe('Zod allow-list validators', () => {
  it('validates and defaults pagination parameters', () => {
    expect(paginationSchema.parse({})).toEqual({ page: 1, limit: 12 });
    expect(() => paginationSchema.parse({ limit: 500 })).toThrow();
  });

  it('enforces kebab-case slugs on post drafts', () => {
    const valid = postDraftSchema.parse({
      title: 'Kajian Sanad Kasyifatus Saja',
      slug: 'kajian-sanad-kasyifatus-saja',
      categoryId: 'cat-1',
      excerpt: 'Ringkasan kajian filologis atas kitab Kasyifatus Saja.',
      bodyHtml: '<p>Isi kajian mendalam tentang sanad keilmuan Nusantara.</p>',
    });
    expect(valid.slug).toBe('kajian-sanad-kasyifatus-saja');

    expect(() =>
      postDraftSchema.parse({
        title: 'Invalid Slug Test',
        slug: 'UPPERCASE/../../etc',
        categoryId: 'cat-1',
        excerpt: 'Ringkasan kajian filologis atas kitab Kasyifatus Saja.',
        bodyHtml: '<p>Isi kajian mendalam tentang sanad keilmuan Nusantara.</p>',
      }),
    ).toThrow();
  });

  it('rejects disallowed upload MIME types and oversized files', () => {
    expect(
      uploadMetadataSchema.parse({
        fileName: 'naskah.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1024 * 1024,
      }).mimeType,
    ).toBe('application/pdf');

    expect(() =>
      uploadMetadataSchema.parse({
        fileName: 'shell.php',
        mimeType: 'application/x-php',
        sizeBytes: 100,
      }),
    ).toThrow();

    expect(() =>
      uploadMetadataSchema.parse({
        fileName: 'huge.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 25 * 1024 * 1024,
      }),
    ).toThrow();
  });

  it('validates contributor application fields', () => {
    const parsed = contributorApplicationSchema.parse({
      fullName: 'Ust. Muhammad Hamdan',
      email: 'hamdan@pesantren.id',
      affiliation: 'PP. Tebuireng',
      expertise: ['Filologi'],
      scriptsReadable: ['Pegon Jawa'],
      motivation: 'Ingin ikut mendokumentasikan naskah klasik pesantren di Jawa Timur.',
    });
    expect(parsed.email).toBe('hamdan@pesantren.id');
  });
});
