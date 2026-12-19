import { buildCanonicalUrl } from '@/lib/format';

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export function buildBreadcrumbJsonLd(items: readonly BreadcrumbItem[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: buildCanonicalUrl(item.path),
    })),
  };
}

export interface ArticleJsonLdInput {
  slug: string;
  title: string;
  excerpt: string;
  authorName: string;
  publishedAt: string;
  imagePath: string;
}

export function buildArticleJsonLd(input: ArticleJsonLdInput): Record<string, unknown> {
  const url = buildCanonicalUrl(`/wacana/${input.slug}`);
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: input.title,
    description: input.excerpt,
    image: buildCanonicalUrl(input.imagePath),
    datePublished: input.publishedAt,
    dateModified: input.publishedAt,
    author: {
      '@type': 'Person',
      name: input.authorName,
    },
    publisher: {
      '@type': 'Organization',
      name: 'Nahdlatut Turats',
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': url,
    },
  };
}

export interface PersonJsonLdInput {
  slug: string;
  name: string;
  alternateName?: string;
  description: string;
  birthYear?: number;
  deathYear?: number;
  imagePath: string;
}

export function buildPersonJsonLd(input: PersonJsonLdInput): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: input.name,
    ...(input.alternateName ? { alternateName: input.alternateName } : {}),
    description: input.description,
    image: buildCanonicalUrl(input.imagePath),
    url: buildCanonicalUrl(`/ulama/${input.slug}`),
    ...(input.birthYear ? { birthDate: String(input.birthYear) } : {}),
    ...(input.deathYear ? { deathDate: String(input.deathYear) } : {}),
  };
}
