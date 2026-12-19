import { describe, expect, it } from 'vitest';
import { getProductBySlug, STORE_PRODUCTS } from '@/lib/data/store-data';
import { buildProductJsonLd } from '@/lib/seo';

describe('Store catalog & Product JSON-LD', () => {
  it('retrieves product by slug and returns undefined for unknown slug', () => {
    const product = getProductBySlug('tafsir-marah-labid');
    expect(product?.basePrice).toBe(345000);
    expect(product?.variants.length).toBeGreaterThanOrEqual(2);
    expect(getProductBySlug('tidak-ada')).toBeUndefined();
  });

  it('builds valid Product Offer JSON-LD', () => {
    const p = STORE_PRODUCTS[0];
    expect(p).toBeDefined();
    if (!p) return;
    const ld = buildProductJsonLd({
      slug: p.slug,
      name: p.title,
      description: p.description,
      price: p.basePrice,
      inStock: p.inStock,
    });
    expect(ld['@type']).toBe('Product');
    const offer = ld['offers'] as { priceCurrency: string; price: number };
    expect(offer.priceCurrency).toBe('IDR');
    expect(offer.price).toBe(345000);
  });
});
