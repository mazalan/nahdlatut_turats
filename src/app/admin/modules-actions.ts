'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import {
  categories,
  contributorApplications,
  events,
  manuscripts,
  orders,
  products,
  roles,
  tags,
  teamMembers,
  users,
} from '@/db/schema';
import { requireMenuPermission, writeAuditLog } from '@/lib/dal/rbac';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';
import {
  ALLOWED_PAYMENT_TRANSITIONS,
  categoryUpsertSchema,
  contributorReviewSchema,
  eventUpsertSchema,
  idOnlySchema,
  isOrderShippingValid,
  manuscriptUpsertSchema,
  orderUpdateSchema,
  productUpsertSchema,
  tagCreateSchema,
  teamMemberUpsertSchema,
} from '@/lib/validators/admin-modules';

export interface ModuleActionResult {
  ok: boolean;
  message: string;
  id?: string;
}

function handleErr(err: unknown): ModuleActionResult {
  if (err instanceof UnauthorizedError) {
    return { ok: false, message: 'Sesi tidak valid. Silakan login kembali.' };
  }
  if (err instanceof ForbiddenError) {
    return { ok: false, message: err.message };
  }
  if (err instanceof Error && err.message.includes('duplicate key')) {
    return { ok: false, message: 'Slug atau kode unik sudah digunakan oleh entri lain.' };
  }
  return {
    ok: false,
    message: err instanceof Error ? err.message : 'Terjadi kesalahan pada server.',
  };
}

// ------------------------------------------------------------------
// 1. Inventarisasi Manuskrip Kuno
// ------------------------------------------------------------------
export async function upsertManuscriptAction(raw: unknown): Promise<ModuleActionResult> {
  try {
    const parsed = manuscriptUpsertSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data naskah tidak valid.' };
    }
    const data = parsed.data;
    const isEdit = Boolean(data.id);
    const actor = await requireMenuPermission('inventaris', isEdit ? 'update' : 'create');

    if (isEdit && data.id) {
      await db
        .update(manuscripts)
        .set({
          inventoryCode: data.inventoryCode,
          slug: data.slug,
          title: data.title,
          arabicTitle: data.arabicTitle ?? null,
          authorUlamaId: data.authorUlamaId || null,
          collectionOwner: data.collectionOwner,
          scriptType: data.scriptType,
          material: data.material,
          dimensions: data.dimensions ?? null,
          inkNotes: data.inkNotes ?? null,
          colophon: data.colophon ?? null,
          physicalCondition: data.physicalCondition,
          status: data.status,
          accessLevel: data.accessLevel,
          totalPages: data.totalPages,
          coverKey: data.coverKey ?? null,
          updatedAt: new Date(),
        })
        .where(eq(manuscripts.id, data.id));

      await writeAuditLog({
        actorId: actor.userId,
        action: 'manuscript.updated',
        targetType: 'manuscripts',
        targetId: data.id,
        metadata: `code=${data.inventoryCode}, status=${data.status}`,
      });
      revalidatePath('/admin/inventaris');
      revalidatePath('/inventaris');
      return { ok: true, message: `Naskah "${data.title}" diperbarui.`, id: data.id };
    }

    const id = `ms-${randomUUID()}`;
    await db.insert(manuscripts).values({
      id,
      inventoryCode: data.inventoryCode,
      slug: data.slug,
      title: data.title,
      arabicTitle: data.arabicTitle ?? null,
      authorUlamaId: data.authorUlamaId || null,
      collectionOwner: data.collectionOwner,
      scriptType: data.scriptType,
      material: data.material,
      dimensions: data.dimensions ?? null,
      inkNotes: data.inkNotes ?? null,
      colophon: data.colophon ?? null,
      physicalCondition: data.physicalCondition,
      status: data.status,
      accessLevel: data.accessLevel,
      totalPages: data.totalPages,
      coverKey: data.coverKey ?? null,
    });

    await writeAuditLog({
      actorId: actor.userId,
      action: 'manuscript.created',
      targetType: 'manuscripts',
      targetId: id,
      metadata: `code=${data.inventoryCode}`,
    });
    revalidatePath('/admin/inventaris');
    revalidatePath('/inventaris');
    return { ok: true, message: `Naskah "${data.title}" berhasil didaftarkan.`, id };
  } catch (err: unknown) {
    return handleErr(err);
  }
}

export async function deleteManuscriptAction(id: string): Promise<ModuleActionResult> {
  try {
    const actor = await requireMenuPermission('inventaris', 'delete');
    const parsed = idOnlySchema.safeParse({ id });
    if (!parsed.success) return { ok: false, message: 'ID naskah tidak valid.' };

    await db.delete(manuscripts).where(eq(manuscripts.id, parsed.data.id));
    await writeAuditLog({
      actorId: actor.userId,
      action: 'manuscript.deleted',
      targetType: 'manuscripts',
      targetId: parsed.data.id,
    });
    revalidatePath('/admin/inventaris');
    revalidatePath('/inventaris');
    return { ok: true, message: 'Naskah berhasil dihapus dari inventaris.' };
  } catch (err: unknown) {
    return handleErr(err);
  }
}

// ------------------------------------------------------------------
// 2. Produk Turats Store
// ------------------------------------------------------------------
export async function upsertProductAction(raw: unknown): Promise<ModuleActionResult> {
  try {
    const parsed = productUpsertSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data produk tidak valid.' };
    }
    const data = parsed.data;
    const isEdit = Boolean(data.id);
    const actor = await requireMenuPermission('store', isEdit ? 'update' : 'create');

    if (isEdit && data.id) {
      await db
        .update(products)
        .set({
          slug: data.slug,
          title: data.title,
          category: data.category,
          description: data.description ?? null,
          isbn: data.isbn ?? null,
          price: data.price,
          stock: data.stock,
          weightGrams: data.weightGrams,
          isPublished: data.isPublished,
          coverKey: data.coverKey ?? null,
          variants: data.variants,
          updatedAt: new Date(),
        })
        .where(eq(products.id, data.id));

      await writeAuditLog({
        actorId: actor.userId,
        action: 'store.product_updated',
        targetType: 'products',
        targetId: data.id,
        metadata: `slug=${data.slug}, price=${data.price}, stock=${data.stock}`,
      });
      revalidatePath('/admin/store');
      revalidatePath('/store');
      return { ok: true, message: `Produk "${data.title}" diperbarui.`, id: data.id };
    }

    const id = `prd-${randomUUID()}`;
    await db.insert(products).values({
      id,
      slug: data.slug,
      title: data.title,
      category: data.category,
      description: data.description ?? null,
      isbn: data.isbn ?? null,
      price: data.price,
      stock: data.stock,
      weightGrams: data.weightGrams,
      isPublished: data.isPublished,
      coverKey: data.coverKey ?? null,
      variants: data.variants,
    });

    await writeAuditLog({
      actorId: actor.userId,
      action: 'store.product_created',
      targetType: 'products',
      targetId: id,
      metadata: `slug=${data.slug}`,
    });
    revalidatePath('/admin/store');
    revalidatePath('/store');
    return { ok: true, message: `Produk "${data.title}" ditambahkan ke Store.`, id };
  } catch (err: unknown) {
    return handleErr(err);
  }
}

export async function deleteProductAction(id: string): Promise<ModuleActionResult> {
  try {
    const actor = await requireMenuPermission('store', 'delete');
    const parsed = idOnlySchema.safeParse({ id });
    if (!parsed.success) return { ok: false, message: 'ID produk tidak valid.' };

    await db.delete(products).where(eq(products.id, parsed.data.id));
    await writeAuditLog({
      actorId: actor.userId,
      action: 'store.product_deleted',
      targetType: 'products',
      targetId: parsed.data.id,
    });
    revalidatePath('/admin/store');
    revalidatePath('/store');
    return { ok: true, message: 'Produk berhasil dihapus.' };
  } catch (err: unknown) {
    return handleErr(err);
  }
}

// ------------------------------------------------------------------
// 3. Pesanan Store
// ------------------------------------------------------------------
export async function updateOrderFulfillmentAction(raw: unknown): Promise<ModuleActionResult> {
  try {
    const actor = await requireMenuPermission('orders', 'update');
    const parsed = orderUpdateSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data pesanan tidak valid.' };
    }
    const data = parsed.data;

    const [current] = await db
      .select({
        id: orders.id,
        orderCode: orders.orderCode,
        paymentStatus: orders.paymentStatus,
      })
      .from(orders)
      .where(eq(orders.id, data.orderId))
      .limit(1);

    if (!current) return { ok: false, message: 'Pesanan tidak ditemukan.' };

    const allowedPayments = ALLOWED_PAYMENT_TRANSITIONS[current.paymentStatus];
    if (!allowedPayments.includes(data.paymentStatus)) {
      return {
        ok: false,
        message: `Transisi status bayar "${current.paymentStatus}" → "${data.paymentStatus}" tidak diizinkan.`,
      };
    }

    if (!isOrderShippingValid(data.paymentStatus, data.shippingStatus)) {
      return {
        ok: false,
        message: 'Pesanan belum lunas (paid) tidak boleh ditandai dikirim atau diterima.',
      };
    }

    await db
      .update(orders)
      .set({
        paymentStatus: data.paymentStatus,
        shippingStatus: data.shippingStatus,
        courierName: data.courierName ?? null,
        trackingNumber: data.trackingNumber ?? null,
        notes: data.notes ?? null,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, data.orderId));

    await writeAuditLog({
      actorId: actor.userId,
      action: 'store.order_updated',
      targetType: 'orders',
      targetId: data.orderId,
      metadata: `code=${current.orderCode}, pay=${data.paymentStatus}, ship=${data.shippingStatus}`,
    });

    revalidatePath('/admin/orders');
    return { ok: true, message: `Pesanan ${current.orderCode} diperbarui.` };
  } catch (err: unknown) {
    return handleErr(err);
  }
}

// ------------------------------------------------------------------
// 4. Kurasi Pendaftaran Kontributor
// ------------------------------------------------------------------
export async function reviewContributorApplicationAction(
  raw: unknown,
): Promise<ModuleActionResult> {
  try {
    const actor = await requireMenuPermission('contributors', 'verify');
    const parsed = contributorReviewSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data kurasi tidak valid.' };
    }
    const data = parsed.data;

    if (data.status === 'rejected' && !(data.reviewerNote ?? '').trim()) {
      return { ok: false, message: 'Harap cantumkan alasan penolakan pada catatan reviewer.' };
    }

    const [app] = await db
      .select({
        id: contributorApplications.id,
        userId: contributorApplications.userId,
        email: contributorApplications.email,
        fullName: contributorApplications.fullName,
      })
      .from(contributorApplications)
      .where(eq(contributorApplications.id, data.applicationId))
      .limit(1);

    if (!app) return { ok: false, message: 'Pengajuan kontributor tidak ditemukan.' };

    await db.transaction(async (tx) => {
      await tx
        .update(contributorApplications)
        .set({
          status: data.status,
          reviewerNote: data.reviewerNote ?? null,
          reviewedBy: actor.userId,
          reviewedAt: new Date(),
        })
        .where(eq(contributorApplications.id, app.id));

      // Promote linked user account to contributor role if approved (never downgrade higher admins)
      if (data.status === 'approved' && app.userId) {
        const [contribRole] = await tx
          .select({ id: roles.id })
          .from(roles)
          .where(eq(roles.slug, 'kontributor'))
          .limit(1);

        const [targetUser] = await tx
          .select({ id: users.id, role: users.role, roleId: users.roleId })
          .from(users)
          .where(eq(users.id, app.userId))
          .limit(1);

        if (targetUser && targetUser.role === 'kontributor' && !targetUser.roleId && contribRole) {
          await tx
            .update(users)
            .set({
              roleId: contribRole.id,
              updatedAt: new Date(),
            })
            .where(eq(users.id, targetUser.id));
        }
      }
    });

    await writeAuditLog({
      actorId: actor.userId,
      action: `contributor.application_${data.status}`,
      targetType: 'contributor_applications',
      targetId: app.id,
      metadata: `email=${app.email}`,
    });

    revalidatePath('/admin/contributors');
    return {
      ok: true,
      message: `Pengajuan ${app.fullName} ditandai sebagai "${data.status}".`,
    };
  } catch (err: unknown) {
    return handleErr(err);
  }
}

// ------------------------------------------------------------------
// 5. Agenda & Turats Center
// ------------------------------------------------------------------
export async function upsertEventAction(raw: unknown): Promise<ModuleActionResult> {
  try {
    const parsed = eventUpsertSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data agenda tidak valid.' };
    }
    const data = parsed.data;
    const isEdit = Boolean(data.id);
    const actor = await requireMenuPermission('agenda', isEdit ? 'update' : 'create');

    const startAtDate = new Date(data.startAt);
    const endAtDate = data.endAt ? new Date(data.endAt) : null;
    if (Number.isNaN(startAtDate.getTime())) {
      return { ok: false, message: 'Format tanggal mulai tidak valid.' };
    }

    if (isEdit && data.id) {
      await db
        .update(events)
        .set({
          slug: data.slug,
          title: data.title,
          type: data.type,
          startAt: startAtDate,
          endAt: endAtDate,
          location: data.location,
          speakerNames: data.speakerNames ?? null,
          description: data.description ?? null,
          registrationUrl: data.registrationUrl ?? null,
          coverKey: data.coverKey ?? null,
          quota: data.quota,
          registeredCount: data.registeredCount,
          isOpen: data.isOpen,
        })
        .where(eq(events.id, data.id));

      await writeAuditLog({
        actorId: actor.userId,
        action: 'agenda.event_updated',
        targetType: 'events',
        targetId: data.id,
        metadata: `slug=${data.slug}`,
      });
      revalidatePath('/admin/agenda');
      revalidatePath('/agenda');
      revalidatePath('/turats-center');
      return { ok: true, message: `Agenda "${data.title}" diperbarui.`, id: data.id };
    }

    const id = `evt-${randomUUID()}`;
    await db.insert(events).values({
      id,
      slug: data.slug,
      title: data.title,
      type: data.type,
      startAt: startAtDate,
      endAt: endAtDate,
      location: data.location,
      speakerNames: data.speakerNames ?? null,
      description: data.description ?? null,
      registrationUrl: data.registrationUrl ?? null,
      coverKey: data.coverKey ?? null,
      quota: data.quota,
      registeredCount: data.registeredCount,
      isOpen: data.isOpen,
    });

    await writeAuditLog({
      actorId: actor.userId,
      action: 'agenda.event_created',
      targetType: 'events',
      targetId: id,
      metadata: `slug=${data.slug}`,
    });
    revalidatePath('/admin/agenda');
    revalidatePath('/agenda');
    revalidatePath('/turats-center');
    return { ok: true, message: `Agenda "${data.title}" berhasil dibuat.`, id };
  } catch (err: unknown) {
    return handleErr(err);
  }
}

export async function deleteEventAction(id: string): Promise<ModuleActionResult> {
  try {
    const actor = await requireMenuPermission('agenda', 'delete');
    const parsed = idOnlySchema.safeParse({ id });
    if (!parsed.success) return { ok: false, message: 'ID agenda tidak valid.' };

    await db.delete(events).where(eq(events.id, parsed.data.id));
    await writeAuditLog({
      actorId: actor.userId,
      action: 'agenda.event_deleted',
      targetType: 'events',
      targetId: parsed.data.id,
    });
    revalidatePath('/admin/agenda');
    revalidatePath('/agenda');
    revalidatePath('/turats-center');
    return { ok: true, message: 'Agenda berhasil dihapus.' };
  } catch (err: unknown) {
    return handleErr(err);
  }
}

// ------------------------------------------------------------------
// 6. Kategori & Tag Wacana
// ------------------------------------------------------------------
export async function upsertCategoryAction(raw: unknown): Promise<ModuleActionResult> {
  try {
    const parsed = categoryUpsertSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data kategori tidak valid.' };
    }
    const data = parsed.data;
    const isEdit = Boolean(data.id);
    const actor = await requireMenuPermission('categories', isEdit ? 'update' : 'create');

    if (isEdit && data.id) {
      await db
        .update(categories)
        .set({
          slug: data.slug,
          name: data.name,
          type: data.type,
          description: data.description ?? null,
        })
        .where(eq(categories.id, data.id));

      await writeAuditLog({
        actorId: actor.userId,
        action: 'cms.category_updated',
        targetType: 'categories',
        targetId: data.id,
        metadata: `slug=${data.slug}`,
      });
      revalidatePath('/admin/categories');
      revalidatePath('/admin/posts');
      return { ok: true, message: `Kategori "${data.name}" diperbarui.`, id: data.id };
    }

    const id = `cat-${randomUUID()}`;
    await db.insert(categories).values({
      id,
      slug: data.slug,
      name: data.name,
      type: data.type,
      description: data.description ?? null,
    });

    await writeAuditLog({
      actorId: actor.userId,
      action: 'cms.category_created',
      targetType: 'categories',
      targetId: id,
      metadata: `slug=${data.slug}`,
    });
    revalidatePath('/admin/categories');
    revalidatePath('/admin/posts');
    return { ok: true, message: `Kategori "${data.name}" berhasil dibuat.`, id };
  } catch (err: unknown) {
    return handleErr(err);
  }
}

export async function deleteCategoryAction(id: string): Promise<ModuleActionResult> {
  try {
    const actor = await requireMenuPermission('categories', 'delete');
    const parsed = idOnlySchema.safeParse({ id });
    if (!parsed.success) return { ok: false, message: 'ID kategori tidak valid.' };

    await db.delete(categories).where(eq(categories.id, parsed.data.id));
    await writeAuditLog({
      actorId: actor.userId,
      action: 'cms.category_deleted',
      targetType: 'categories',
      targetId: parsed.data.id,
    });
    revalidatePath('/admin/categories');
    return { ok: true, message: 'Kategori berhasil dihapus.' };
  } catch (err: unknown) {
    return handleErr(err);
  }
}

export async function createTagAction(raw: unknown): Promise<ModuleActionResult> {
  try {
    const actor = await requireMenuPermission('categories', 'create');
    const parsed = tagCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data tag tidak valid.' };
    }

    const id = `tag-${randomUUID()}`;
    await db.insert(tags).values({
      id,
      slug: parsed.data.slug,
      name: parsed.data.name,
    });
    await writeAuditLog({
      actorId: actor.userId,
      action: 'cms.tag_created',
      targetType: 'tags',
      targetId: id,
      metadata: `slug=${parsed.data.slug}`,
    });
    revalidatePath('/admin/categories');
    return { ok: true, message: `Tag "${parsed.data.name}" ditambahkan.`, id };
  } catch (err: unknown) {
    return handleErr(err);
  }
}

export async function deleteTagAction(id: string): Promise<ModuleActionResult> {
  try {
    const actor = await requireMenuPermission('categories', 'delete');
    const parsed = idOnlySchema.safeParse({ id });
    if (!parsed.success) return { ok: false, message: 'ID tag tidak valid.' };

    await db.delete(tags).where(eq(tags.id, parsed.data.id));
    await writeAuditLog({
      actorId: actor.userId,
      action: 'cms.tag_deleted',
      targetType: 'tags',
      targetId: parsed.data.id,
    });
    revalidatePath('/admin/categories');
    return { ok: true, message: 'Tag berhasil dihapus.' };
  } catch (err: unknown) {
    return handleErr(err);
  }
}

// ------------------------------------------------------------------
// 7. Profil Tim Nahdlatut Turats
// ------------------------------------------------------------------
export async function upsertTeamMemberAction(raw: unknown): Promise<ModuleActionResult> {
  try {
    const parsed = teamMemberUpsertSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? 'Data tim tidak valid.' };
    }
    const data = parsed.data;
    const isEdit = Boolean(data.id);
    const actor = await requireMenuPermission('team', isEdit ? 'update' : 'create');

    if (isEdit && data.id) {
      await db
        .update(teamMembers)
        .set({
          name: data.name,
          roleTitle: data.roleTitle,
          division: data.division,
          bio: data.bio ?? null,
          email: data.email ?? null,
          photoKey: data.photoKey ?? null,
          sortOrder: data.sortOrder,
          isActive: data.isActive,
        })
        .where(eq(teamMembers.id, data.id));

      await writeAuditLog({
        actorId: actor.userId,
        action: 'team.member_updated',
        targetType: 'team_members',
        targetId: data.id,
        metadata: `name=${data.name}`,
      });
      revalidatePath('/admin/team');
      revalidatePath('/tim');
      return { ok: true, message: `Profil "${data.name}" diperbarui.`, id: data.id };
    }

    const id = `tm-${randomUUID()}`;
    await db.insert(teamMembers).values({
      id,
      name: data.name,
      roleTitle: data.roleTitle,
      division: data.division,
      bio: data.bio ?? null,
      email: data.email ?? null,
      photoKey: data.photoKey ?? null,
      sortOrder: data.sortOrder,
      isActive: data.isActive,
    });

    await writeAuditLog({
      actorId: actor.userId,
      action: 'team.member_created',
      targetType: 'team_members',
      targetId: id,
      metadata: `name=${data.name}`,
    });
    revalidatePath('/admin/team');
    revalidatePath('/tim');
    return { ok: true, message: `Anggota tim "${data.name}" ditambahkan.`, id };
  } catch (err: unknown) {
    return handleErr(err);
  }
}

export async function deleteTeamMemberAction(id: string): Promise<ModuleActionResult> {
  try {
    const actor = await requireMenuPermission('team', 'delete');
    const parsed = idOnlySchema.safeParse({ id });
    if (!parsed.success) return { ok: false, message: 'ID anggota tim tidak valid.' };

    await db.delete(teamMembers).where(eq(teamMembers.id, parsed.data.id));
    await writeAuditLog({
      actorId: actor.userId,
      action: 'team.member_deleted',
      targetType: 'team_members',
      targetId: parsed.data.id,
    });
    revalidatePath('/admin/team');
    revalidatePath('/tim');
    return { ok: true, message: 'Anggota tim berhasil dihapus.' };
  } catch (err: unknown) {
    return handleErr(err);
  }
}
