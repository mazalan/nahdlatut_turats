-- Run BEFORE `bun run db:migrate` on a large production database (outside a transaction):
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/sql/0014-concurrent-indexes.sql
-- CONCURRENTLY builds each index without blocking writes. Migration 0014 then skips them.
-- If a build is interrupted, drop the INVALID index it leaves behind and rerun.

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX CONCURRENTLY IF NOT EXISTS "maktabah_books_title_ar_trgm_idx" ON "maktabah_books" USING gin ("title_ar" gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS "maktabah_books_title_latin_trgm_idx" ON "maktabah_books" USING gin ("title_latin" gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS "maktabah_books_arabic_norm_trgm_idx" ON "maktabah_books" USING gin ("arabic_normalized" gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS "maktabah_books_author_ar_trgm_idx" ON "maktabah_books" USING gin ("author_name_ar" gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS "maktabah_books_author_latin_trgm_idx" ON "maktabah_books" USING gin ("author_name_latin" gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS "maktabah_pages_body_norm_trgm_idx" ON "maktabah_pages" USING gin ("body_normalized_ar" gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS "maktabah_pages_verified_by_idx" ON "maktabah_pages" USING btree ("verified_by");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "maktabah_trans_generated_by_idx" ON "maktabah_translations" USING btree ("generated_by");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "maktabah_sync_jobs_created_by_idx" ON "maktabah_sync_jobs" USING btree ("created_by");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "posts_reviewer_idx" ON "posts" USING btree ("reviewer_id");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "order_items_product_idx" ON "order_items" USING btree ("product_id");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "post_revisions_editor_idx" ON "post_revisions" USING btree ("editor_id");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "media_assets_uploaded_by_idx" ON "media_assets" USING btree ("uploaded_by");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "digitization_projects_published_book_idx" ON "digitization_projects" USING btree ("published_book_id");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "digitization_pages_reviewed_by_idx" ON "digitization_pages" USING btree ("reviewed_by");
