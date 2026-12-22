-- Additive migration: trigram indexes for ILIKE search + indexes on unindexed foreign keys.
-- Indexes only: no data, column or query-result change.
-- On a large production database run scripts/sql/0014-concurrent-indexes.sql first
-- (CREATE INDEX CONCURRENTLY, no write lock); this migration then finds every index
-- already present and becomes a no-op.

CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "maktabah_books_title_ar_trgm_idx" ON "maktabah_books" USING gin ("title_ar" gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "maktabah_books_title_latin_trgm_idx" ON "maktabah_books" USING gin ("title_latin" gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "maktabah_books_arabic_norm_trgm_idx" ON "maktabah_books" USING gin ("arabic_normalized" gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "maktabah_books_author_ar_trgm_idx" ON "maktabah_books" USING gin ("author_name_ar" gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "maktabah_books_author_latin_trgm_idx" ON "maktabah_books" USING gin ("author_name_latin" gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "maktabah_pages_body_norm_trgm_idx" ON "maktabah_pages" USING gin ("body_normalized_ar" gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "maktabah_pages_verified_by_idx" ON "maktabah_pages" USING btree ("verified_by");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "maktabah_trans_generated_by_idx" ON "maktabah_translations" USING btree ("generated_by");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "maktabah_sync_jobs_created_by_idx" ON "maktabah_sync_jobs" USING btree ("created_by");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "posts_reviewer_idx" ON "posts" USING btree ("reviewer_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "order_items_product_idx" ON "order_items" USING btree ("product_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "post_revisions_editor_idx" ON "post_revisions" USING btree ("editor_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "media_assets_uploaded_by_idx" ON "media_assets" USING btree ("uploaded_by");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "digitization_projects_published_book_idx" ON "digitization_projects" USING btree ("published_book_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "digitization_pages_reviewed_by_idx" ON "digitization_pages" USING btree ("reviewed_by");
