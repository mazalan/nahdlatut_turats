import { describe, expect, it } from 'vitest';
import { DEFAULT_ADMIN_MENUS } from '@/lib/data/rbac-defaults';
import {
  ALLOWED_PAYMENT_TRANSITIONS,
  categoryUpsertSchema,
  contributorReviewSchema,
  eventUpsertSchema,
  isOrderShippingValid,
  manuscriptUpsertSchema,
  orderUpdateSchema,
  productUpsertSchema,
  tagCreateSchema,
  teamMemberUpsertSchema,
} from '@/lib/validators/admin-modules';

describe('Sprint 17 enterprise admin modules — Zod validators & invariants', () => {
  it('validates manuscript upsert and rejects invalid slug', () => {
    const valid = manuscriptUpsertSchema.parse({
      inventoryCode: 'NT-10483',
      slug: 'syarh-hikam-pegon',
      title: 'Syarh al-Hikam Pegon',
      collectionOwner: 'Pesantren Sidogiri',
      scriptType: 'pegon',
      material: 'Kertas Dluwang',
      physicalCondition: 'Baik',
      status: 'verified',
      accessLevel: 'public',
      totalPages: 240,
    });
    expect(valid.inventoryCode).toBe('NT-10483');

    expect(() =>
      manuscriptUpsertSchema.parse({
        inventoryCode: 'NT-9',
        slug: 'INVALID SLUG!',
        title: 'Test',
        collectionOwner: 'Owner',
        scriptType: 'arab',
        material: 'Eropa',
        physicalCondition: 'Baik',
      }),
    ).toThrow();
  });

  it('validates store product with dynamic variants and rejects negative prices', () => {
    const valid = productUpsertSchema.parse({
      slug: 'siraj-ath-thalibin-edisi-kritis',
      title: 'Siraj ath-Thalibin Edisi Kritis',
      category: 'Kitab Tahqiq',
      price: 185000,
      stock: 40,
      weightGrams: 950,
      isPublished: true,
      variants: [
        { label: 'Hardcover', price: 185000, stock: 25 },
        { label: 'Bundel 2 Jilid', price: 340000, stock: 15 },
      ],
    });
    expect(valid.variants).toHaveLength(2);

    expect(() =>
      productUpsertSchema.parse({
        slug: 'negatif',
        title: 'Salah Harga',
        category: 'Kitab',
        price: -1000,
        stock: 1,
      }),
    ).toThrow();
  });

  it('enforces order payment transitions and shipping payment guard', () => {
    expect(ALLOWED_PAYMENT_TRANSITIONS.unpaid).toContain('paid');
    expect(ALLOWED_PAYMENT_TRANSITIONS.paid).not.toContain('unpaid');
    expect(ALLOWED_PAYMENT_TRANSITIONS.refunded).toEqual(['refunded']);

    expect(isOrderShippingValid('unpaid', 'pending')).toBe(true);
    expect(isOrderShippingValid('unpaid', 'shipped')).toBe(false);
    expect(isOrderShippingValid('refunded', 'delivered')).toBe(false);
    expect(isOrderShippingValid('paid', 'shipped')).toBe(true);

    const parsed = orderUpdateSchema.parse({
      orderId: 'ord-1',
      paymentStatus: 'paid',
      shippingStatus: 'shipped',
      courierName: 'JNE',
      trackingNumber: 'JNE12345',
    });
    expect(parsed.courierName).toBe('JNE');
  });

  it('validates event date ordering and blocks unsafe registration URLs', () => {
    const ok = eventUpsertSchema.parse({
      slug: 'workshop-restorasi-2027',
      title: 'Workshop Restorasi Naskah',
      type: 'workshop',
      startAt: '2027-01-10T09:00:00.000Z',
      endAt: '2027-01-10T15:00:00.000Z',
      location: 'Yogyakarta',
      registrationUrl: 'https://nahdlatutturats.id/daftar',
      quota: 50,
    });
    expect(ok.registrationUrl).toBe('https://nahdlatutturats.id/daftar');

    // Reject javascript: XSS URL
    expect(() =>
      eventUpsertSchema.parse({
        slug: 'xss-event',
        title: 'XSS Event',
        type: 'webinar',
        startAt: '2027-01-10T09:00:00.000Z',
        location: 'Online',
        registrationUrl: 'javascript:alert(1)',
      }),
    ).toThrow();

    // Reject endAt < startAt
    expect(() =>
      eventUpsertSchema.parse({
        slug: 'bad-range',
        title: 'Bad Range',
        type: 'festival',
        startAt: '2027-01-10T15:00:00.000Z',
        endAt: '2027-01-10T09:00:00.000Z',
        location: 'Cirebon',
      }),
    ).toThrow();
  });

  it('validates contributor review, categories, tags, and team members', () => {
    expect(
      contributorReviewSchema.parse({ applicationId: 'app-1', status: 'approved' }).status,
    ).toBe('approved');
    expect(
      categoryUpsertSchema.parse({
        slug: 'kajian-sanad',
        name: 'Kajian Sanad',
        type: 'kajian_sanad',
      }).slug,
    ).toBe('kajian-sanad');
    expect(tagCreateSchema.parse({ slug: 'pesantren', name: 'Pesantren' }).name).toBe('Pesantren');
    expect(
      teamMemberUpsertSchema.parse({
        name: 'Dr. KH. Ahmad Fauzi',
        roleTitle: 'Direktur',
        division: 'Pimpinan',
        email: '',
      }).email,
    ).toBeNull();
    expect(() =>
      teamMemberUpsertSchema.parse({
        name: 'Bad Email',
        roleTitle: 'Staff',
        division: 'Riset',
        email: 'bukan-email',
      }),
    ).toThrow();
  });

  it('registers all 7 enterprise module routes in RBAC default menus', () => {
    const slugs = new Set(DEFAULT_ADMIN_MENUS.map((m) => m.slug));
    for (const required of [
      'inventaris',
      'store',
      'orders',
      'contributors',
      'agenda',
      'categories',
      'team',
    ]) {
      expect(slugs.has(required)).toBe(true);
    }
  });
});
