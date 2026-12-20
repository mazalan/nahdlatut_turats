'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { Eye, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { updateOrderFulfillmentAction } from '@/app/admin/modules-actions';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DataTable } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Modal';
import type { AdminOrderRow } from '@/lib/dal/admin-modules';
import { formatRupiah } from '@/lib/format';

const PAY_META: Readonly<Record<AdminOrderRow['paymentStatus'], { label: string; tone: BadgeTone }>> = {
  unpaid: { label: 'Belum Bayar', tone: 'amber' },
  paid: { label: 'Lunas', tone: 'emerald' },
  refunded: { label: 'Refund', tone: 'rose' },
};

const SHIP_META: Readonly<Record<AdminOrderRow['shippingStatus'], { label: string; tone: BadgeTone }>> = {
  pending: { label: 'Menunggu', tone: 'neutral' },
  packed: { label: 'Dikemas', tone: 'sky' },
  shipped: { label: 'Dikirim', tone: 'gold' },
  delivered: { label: 'Diterima', tone: 'emerald' },
};

export function OrdersManagerClient({
  initialItems,
  isDatabaseLive,
}: {
  initialItems: readonly AdminOrderRow[];
  isDatabaseLive: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [payFilter, setPayFilter] = useState<'all' | AdminOrderRow['paymentStatus']>('all');
  const [selected, setSelected] = useState<AdminOrderRow | null>(null);

  const [paymentStatus, setPaymentStatus] = useState<AdminOrderRow['paymentStatus']>('unpaid');
  const [shippingStatus, setShippingStatus] = useState<AdminOrderRow['shippingStatus']>('pending');
  const [courierName, setCourierName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [notes, setNotes] = useState('');

  const filtered = useMemo(() => {
    if (payFilter === 'all') return [...initialItems];
    return initialItems.filter((o) => o.paymentStatus === payFilter);
  }, [initialItems, payFilter]);

  function openDetail(order: AdminOrderRow): void {
    setSelected(order);
    setPaymentStatus(order.paymentStatus);
    setShippingStatus(order.shippingStatus);
    setCourierName(order.courierName ?? '');
    setTrackingNumber(order.trackingNumber ?? '');
    setNotes(order.notes ?? '');
  }

  function handleSave(e: React.FormEvent): void {
    e.preventDefault();
    if (!selected) return;
    startTransition(async () => {
      const res = await updateOrderFulfillmentAction({
        orderId: selected.id,
        paymentStatus,
        shippingStatus,
        courierName: courierName || null,
        trackingNumber: trackingNumber || null,
        notes: notes || null,
      });
      if (res.ok) {
        toast.success(res.message);
        setSelected(null);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  const columns: LegacyColumnDef<AdminOrderRow, unknown>[] = [
    {
      accessorKey: 'orderCode',
      header: 'Kode Order',
      cell: ({ row }) => (
        <code className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[11px] font-semibold text-brand">
          {row.original.orderCode}
        </code>
      ),
    },
    {
      accessorKey: 'customerName',
      header: 'Pembeli',
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-fg">{row.original.customerName}</p>
          <p className="text-[11px] text-fg-muted">{row.original.customerEmail}</p>
        </div>
      ),
    },
    {
      accessorKey: 'totalAmount',
      header: 'Total',
      cell: ({ row }) => (
        <span className="font-semibold tabular-nums text-fg">
          {formatRupiah(row.original.totalAmount)}
        </span>
      ),
    },
    {
      accessorKey: 'paymentStatus',
      header: 'Pembayaran',
      cell: ({ row }) => {
        const st = PAY_META[row.original.paymentStatus];
        return (
          <Badge tone={st.tone} dot>
            {st.label}
          </Badge>
        );
      },
    },
    {
      accessorKey: 'shippingStatus',
      header: 'Pengiriman',
      cell: ({ row }) => {
        const st = SHIP_META[row.original.shippingStatus];
        return (
          <Badge tone={st.tone} dot>
            {st.label}
          </Badge>
        );
      },
    },
    {
      id: 'actions',
      header: 'Detail',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Button variant="outline" size="sm" onClick={() => openDetail(row.original)}>
            <Eye className="h-3.5 w-3.5" />
            Kelola
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {!isDatabaseLive ? (
        <div className="rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          PostgreSQL belum terhubung atau migrasi <code>0009</code> belum dijalankan.
        </div>
      ) : null}

      <DataTable
        data={filtered}
        columns={columns}
        searchPlaceholder="Cari kode order, nama pembeli, atau email…"
        emptyTitle="Belum ada pesanan masuk"
        emptyDescription="Pesanan dari Turats Store akan tampil di sini secara otomatis."
        toolbarSlot={
          <select
            aria-label="Filter status pembayaran"
            value={payFilter}
            onChange={(e) => setPayFilter(e.target.value as 'all' | AdminOrderRow['paymentStatus'])}
            className="h-9 rounded-xl border border-line bg-surface px-3 text-xs text-fg outline-none focus:border-brand"
          >
            <option value="all">Semua Pembayaran ({initialItems.length})</option>
            <option value="unpaid">Belum Bayar</option>
            <option value="paid">Lunas</option>
            <option value="refunded">Refund</option>
          </select>
        }
        csvExport={{
          fileName: 'pesanan-turats-store',
          columns: [
            { header: 'Kode Order', accessor: (o) => o.orderCode },
            { header: 'Pembeli', accessor: (o) => o.customerName },
            { header: 'Email', accessor: (o) => o.customerEmail },
            { header: 'Telepon', accessor: (o) => o.customerPhone ?? '' },
            { header: 'Total', accessor: (o) => o.totalAmount },
            { header: 'Pembayaran', accessor: (o) => o.paymentStatus },
            { header: 'Pengiriman', accessor: (o) => o.shippingStatus },
            { header: 'Kurir', accessor: (o) => o.courierName ?? '' },
            { header: 'Resi', accessor: (o) => o.trackingNumber ?? '' },
            { header: 'Tanggal', accessor: (o) => o.createdAt },
          ],
        }}
      />

      <Drawer
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        title={`Pesanan ${selected?.orderCode ?? ''}`}
        description="Perbarui status pembayaran, pengiriman, kurir, dan nomor resi."
      >
        {selected ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-line bg-surface-soft p-3.5">
              <p className="font-semibold text-fg">{selected.customerName}</p>
              <p className="text-fg-muted">{selected.customerEmail}</p>
              {selected.customerPhone ? (
                <p className="mt-0.5 text-fg-muted">{selected.customerPhone}</p>
              ) : null}
              {selected.shippingAddress ? (
                <p className="mt-2 border-t border-line pt-2 text-fg-secondary">
                  {selected.shippingAddress}
                </p>
              ) : null}
            </div>

            <div className="rounded-xl border border-line bg-surface-soft p-3.5">
              <p className="mb-2 font-semibold text-fg">Item Pesanan ({selected.items.length})</p>
              <ul className="divide-y divide-line">
                {selected.items.map((it) => (
                  <li key={it.id} className="flex justify-between gap-2 py-2">
                    <div>
                      <p className="font-medium text-fg">{it.productTitle}</p>
                      <p className="text-[11px] text-fg-muted">
                        {it.variantLabel} × {it.quantity}
                      </p>
                    </div>
                    <span className="font-semibold tabular-nums text-fg">
                      {formatRupiah(it.unitPrice * it.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex justify-between border-t border-line pt-2 text-sm font-bold text-fg">
                <span>Total</span>
                <span className="tabular-nums">{formatRupiah(selected.totalAmount)}</span>
              </div>
            </div>

            <form onSubmit={handleSave} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="block font-semibold text-fg-secondary">
                  Status Bayar
                  <select
                    value={paymentStatus}
                    onChange={(e) =>
                      setPaymentStatus(e.target.value as AdminOrderRow['paymentStatus'])
                    }
                    className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-2.5 font-normal text-fg outline-none focus:border-brand"
                  >
                    <option value="unpaid">Belum Bayar</option>
                    <option value="paid">Lunas</option>
                    <option value="refunded">Refund</option>
                  </select>
                </label>
                <label className="block font-semibold text-fg-secondary">
                  Status Kirim
                  <select
                    value={shippingStatus}
                    onChange={(e) =>
                      setShippingStatus(e.target.value as AdminOrderRow['shippingStatus'])
                    }
                    className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-2.5 font-normal text-fg outline-none focus:border-brand"
                  >
                    <option value="pending">Menunggu</option>
                    <option value="packed">Dikemas</option>
                    <option value="shipped">Dikirim</option>
                    <option value="delivered">Diterima</option>
                  </select>
                </label>
              </div>

              <label className="block font-semibold text-fg-secondary">
                Ekspedisi / Kurir
                <input
                  value={courierName}
                  onChange={(e) => setCourierName(e.target.value)}
                  placeholder="JNE / J&T / Pos Indonesia"
                  className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-normal text-fg outline-none focus:border-brand"
                />
              </label>

              <label className="block font-semibold text-fg-secondary">
                Nomor Resi
                <input
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="JP1234567890"
                  className="mt-1 h-9 w-full rounded-xl border border-line bg-surface-soft px-3 font-mono font-normal text-fg outline-none focus:border-brand"
                />
              </label>

              <label className="block font-semibold text-fg-secondary">
                Catatan Admin
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-line bg-surface-soft p-2.5 font-normal text-fg outline-none focus:border-brand"
                />
              </label>

              <div className="flex items-center gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" />
                  Cetak Invoice
                </Button>
                <Button type="submit" className="flex-1" loading={isPending}>
                  Simpan Status
                </Button>
              </div>
            </form>
          </div>
        ) : null}
      </Drawer>
    </div>
  );
}
