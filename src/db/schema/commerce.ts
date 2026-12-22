import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { users } from './auth';

export const applicationStatusEnum = pgEnum('application_status', [
  'pending',
  'review',
  'approved',
  'rejected',
]);

export const eventTypeEnum = pgEnum('event_type', ['webinar', 'workshop', 'festival']);
export const paymentStatusEnum = pgEnum('payment_status', ['unpaid', 'paid', 'refunded']);
export const shippingStatusEnum = pgEnum('shipping_status', [
  'pending',
  'packed',
  'shipped',
  'delivered',
]);

export const contributorApplications = pgTable(
  'contributor_applications',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    fullName: text('full_name').notNull(),
    email: text('email').notNull(),
    phone: text('phone'),
    expertise: jsonb('expertise').$type<string[]>().notNull().default([]),
    scriptsReadable: jsonb('scripts_readable').$type<string[]>().notNull().default([]),
    affiliation: text('affiliation').notNull(),
    focusRegion: text('focus_region'),
    motivation: text('motivation').notNull(),
    sampleFileKey: text('sample_file_key'),
    status: applicationStatusEnum('status').notNull().default('pending'),
    reviewerNote: text('reviewer_note'),
    reviewedBy: text('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('contrib_apps_status_idx').on(t.status),
    index('contrib_apps_user_idx').on(t.userId),
    index('contrib_apps_reviewed_by_idx').on(t.reviewedBy),
  ],
);

export const events = pgTable(
  'events',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    type: eventTypeEnum('type').notNull(),
    startAt: timestamp('start_at', { withTimezone: true }).notNull(),
    endAt: timestamp('end_at', { withTimezone: true }),
    description: text('description'),
    speakerNames: text('speaker_names'),
    registrationUrl: text('registration_url'),
    coverKey: text('cover_key'),
    location: text('location').notNull(),
    quota: integer('quota').notNull().default(0),
    registeredCount: integer('registered_count').notNull().default(0),
    isOpen: boolean('is_open').notNull().default(true),
  },
  (t) => [uniqueIndex('events_slug_idx').on(t.slug), index('events_start_at_idx').on(t.startAt)],
);

export const teamMembers = pgTable(
  'team_members',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    roleTitle: text('role_title').notNull(),
    division: text('division').notNull(),
    bio: text('bio'),
    email: text('email'),
    isActive: boolean('is_active').notNull().default(true),
    photoKey: text('photo_key'),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (t) => [
    index('team_division_order_idx').on(t.division, t.sortOrder),
    index('team_active_order_idx').on(t.isActive, t.sortOrder),
  ],
);

export interface ProductVariant {
  label: string;
  price: number;
  stock: number;
}

export const products = pgTable(
  'products',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    category: text('category').notNull(),
    description: text('description'),
    isbn: text('isbn'),
    price: integer('price').notNull(),
    stock: integer('stock').notNull().default(0),
    weightGrams: integer('weight_grams').notNull().default(0),
    isPublished: boolean('is_published').notNull().default(true),
    variants: jsonb('variants').$type<ProductVariant[]>().notNull().default([]),
    coverKey: text('cover_key'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('products_slug_idx').on(t.slug),
    index('products_category_idx').on(t.category),
    index('products_published_idx').on(t.isPublished),
  ],
);

export const orders = pgTable(
  'orders',
  {
    id: text('id').primaryKey(),
    orderCode: text('order_code').notNull(),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    customerName: text('customer_name').notNull(),
    customerEmail: text('customer_email').notNull(),
    customerPhone: text('customer_phone'),
    shippingAddress: text('shipping_address'),
    courierName: text('courier_name'),
    trackingNumber: text('tracking_number'),
    notes: text('notes'),
    totalAmount: integer('total_amount').notNull(),
    paymentStatus: paymentStatusEnum('payment_status').notNull().default('unpaid'),
    shippingStatus: shippingStatusEnum('shipping_status').notNull().default('pending'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('orders_code_idx').on(t.orderCode),
    index('orders_user_idx').on(t.userId),
    index('orders_created_at_idx').on(t.createdAt),
    index('orders_payment_shipping_idx').on(t.paymentStatus, t.shippingStatus),
  ],
);

export const orderItems = pgTable(
  'order_items',
  {
    id: text('id').primaryKey(),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    variantLabel: text('variant_label').notNull(),
    quantity: integer('quantity').notNull(),
    unitPrice: integer('unit_price').notNull(),
  },
  (t) => [
    index('order_items_order_idx').on(t.orderId),
    index('order_items_product_idx').on(t.productId),
  ],
);
