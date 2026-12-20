'use client';

import { Check, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import type { StoreProduct } from '@/lib/data/store-data';
import { formatRupiah } from '@/lib/format';

export function ProductDetailClient({ product }: { product: StoreProduct }) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [added, setAdded] = useState(false);

  const variant = product.variants[selectedIdx] ?? product.variants[0];
  const activePrice = variant?.price ?? product.basePrice;

  function handleAdd(): void {
    setAdded(true);
    setTimeout(() => setAdded(false), 2400);
  }

  return (
    <div className="space-y-5">
      <div className="font-serif text-3xl font-bold text-brand tabular-nums">
        {formatRupiah(activePrice)}
      </div>

      <div>
        <p className="mb-2 text-xs font-bold text-fg-secondary">Pilih Format Edisi</p>
        <div className="flex flex-wrap gap-2">
          {product.variants.map((v, idx) => (
            <button
              key={v.label}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`h-9 cursor-pointer rounded-full border px-4 text-xs font-semibold transition ${
                idx === selectedIdx
                  ? 'border-brand bg-brand text-brand-fg'
                  : 'border-line bg-surface-soft text-fg-secondary hover:border-accent-gold hover:text-fg'
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={handleAdd}
        className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-brand px-6 text-xs font-bold text-brand-fg transition hover:bg-brand-hover"
      >
        {added ? <Check className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}
        <span>{added ? 'Ditambahkan ke Keranjang' : 'Tambah ke Keranjang'}</span>
      </button>
    </div>
  );
}
