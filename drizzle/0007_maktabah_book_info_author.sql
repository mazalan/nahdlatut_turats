ALTER TABLE "maktabah_books" ADD COLUMN "book_info_ar" text;--> statement-breakpoint
ALTER TABLE "maktabah_books" ADD COLUMN "turath_author_id" integer;--> statement-breakpoint
CREATE INDEX "maktabah_books_turath_author_idx" ON "maktabah_books" USING btree ("turath_author_id");