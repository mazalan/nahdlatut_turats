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

export interface BookJsonLdInput {
  slug: string;
  title: string;
  authorName: string;
  description: string;
  imagePath: string;
  pages?: number;
}

export function buildBookJsonLd(input: BookJsonLdInput): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Book',
    name: input.title,
    author: { '@type': 'Person', name: input.authorName },
    description: input.description,
    image: buildCanonicalUrl(input.imagePath),
    url: buildCanonicalUrl(`/pustaka/${input.slug}`),
    ...(input.pages ? { numberOfPages: input.pages } : {}),
  };
}

export interface EventJsonLdInput {
  name: string;
  startDate: string;
  locationName: string;
  description: string;
}

export function buildEventJsonLd(input: EventJsonLdInput): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: input.name,
    startDate: input.startDate,
    description: input.description,
    location: { '@type': 'Place', name: input.locationName },
    organizer: { '@type': 'Organization', name: 'Nahdlatut Turats' },
  };
}

export interface ProductJsonLdInput {
  slug: string;
  name: string;
  description: string;
  price: number;
  inStock: boolean;
}

export function buildProductJsonLd(input: ProductJsonLdInput): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: input.name,
    description: input.description,
    url: buildCanonicalUrl(`/store/${input.slug}`),
    offers: {
      '@type': 'Offer',
      priceCurrency: 'IDR',
      price: input.price,
      availability: input.inStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
    },
  };
}

const JSON_LD_ESCAPES: Readonly<Record<string, string>> = {
  '<': '\\u003c',
  '>': '\\u003e',
  '&': '\\u0026',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
};

/**
 * Serializes structured data for `<script type="application/ld+json">`.
 * Plain `JSON.stringify` lets a DB value such as `</script><script>…` close the tag
 * and execute (stored XSS). Escaping `<`, `>`, `&` and line separators keeps the
 * output valid JSON with identical parsed content.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/[<>&\u2028\u2029]/g, (ch) => JSON_LD_ESCAPES[ch] ?? ch);
}
