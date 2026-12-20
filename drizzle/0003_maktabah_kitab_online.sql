CREATE TYPE "public"."maktabah_cover_theme" AS ENUM('emerald', 'maroon', 'navy', 'leather', 'gold');--> statement-breakpoint
CREATE TYPE "public"."maktabah_sync_job_status" AS ENUM('queued', 'running', 'done', 'failed');--> statement-breakpoint
CREATE TYPE "public"."maktabah_sync_status" AS ENUM('partial', 'syncing', 'complete');--> statement-breakpoint
CREATE TYPE "public"."maktabah_translation_style" AS ENUM('modern_id', 'tahqiq_pesantren');--> statement-breakpoint
CREATE TABLE "maktabah_books" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"shamela_book_id" integer,
	"turath_book_id" integer,
	"category_id" text NOT NULL,
	"title_ar" text NOT NULL,
	"title_latin" text NOT NULL,
	"arabic_normalized" text NOT NULL,
	"author_name_ar" text NOT NULL,
	"author_name_latin" text NOT NULL,
	"author_ulama_id" text,
	"publisher_info" text,
	"edition_info" text,
	"total_pages" integer DEFAULT 1 NOT NULL,
	"total_volumes" integer DEFAULT 1 NOT NULL,
	"cover_image_key" text,
	"sync_status" "maktabah_sync_status" DEFAULT 'partial' NOT NULL,
	"is_curated_local" boolean DEFAULT false NOT NULL,
	"is_published" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "maktabah_categories" (
	"id" text PRIMARY KEY NOT NULL,
	"shamela_category_id" integer NOT NULL,
	"name_ar" text NOT NULL,
	"name_id" text NOT NULL,
	"slug" text NOT NULL,
	"cover_theme" "maktabah_cover_theme" DEFAULT 'emerald' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "maktabah_pages" (
	"id" text PRIMARY KEY NOT NULL,
	"book_id" text NOT NULL,
	"page_number" integer NOT NULL,
	"volume_number" integer DEFAULT 1 NOT NULL,
	"shamela_page_id" text,
	"body_raw_ar" text NOT NULL,
	"matan_ar" text,
	"syarah_ar" text,
	"footnotes_ar" text,
	"body_diacritized_ar" text,
	"body_normalized_ar" text NOT NULL,
	"citation_markdown" text,
	"is_curated_local" boolean DEFAULT false NOT NULL,
	"verified_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "maktabah_sync_jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"book_id" text NOT NULL,
	"status" "maktabah_sync_job_status" DEFAULT 'queued' NOT NULL,
	"synced_pages" integer DEFAULT 0 NOT NULL,
	"total_pages" integer DEFAULT 0 NOT NULL,
	"last_error" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "maktabah_toc" (
	"id" text PRIMARY KEY NOT NULL,
	"book_id" text NOT NULL,
	"parent_id" text,
	"title_ar" text NOT NULL,
	"page_number" integer NOT NULL,
	"volume_number" integer DEFAULT 1 NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "maktabah_translations" (
	"id" text PRIMARY KEY NOT NULL,
	"page_id" text NOT NULL,
	"style" "maktabah_translation_style" DEFAULT 'modern_id' NOT NULL,
	"target_lang" text DEFAULT 'id' NOT NULL,
	"translated_text" text NOT NULL,
	"model_used" text NOT NULL,
	"prompt_version" text DEFAULT 'v1' NOT NULL,
	"generated_by" text,
	"is_verified" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "maktabah_books" ADD CONSTRAINT "maktabah_books_category_id_maktabah_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."maktabah_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maktabah_books" ADD CONSTRAINT "maktabah_books_author_ulama_id_ulama_id_fk" FOREIGN KEY ("author_ulama_id") REFERENCES "public"."ulama"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maktabah_pages" ADD CONSTRAINT "maktabah_pages_book_id_maktabah_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."maktabah_books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maktabah_pages" ADD CONSTRAINT "maktabah_pages_verified_by_users_id_fk" FOREIGN KEY ("verified_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maktabah_sync_jobs" ADD CONSTRAINT "maktabah_sync_jobs_book_id_maktabah_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."maktabah_books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maktabah_sync_jobs" ADD CONSTRAINT "maktabah_sync_jobs_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maktabah_toc" ADD CONSTRAINT "maktabah_toc_book_id_maktabah_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."maktabah_books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maktabah_translations" ADD CONSTRAINT "maktabah_translations_page_id_maktabah_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."maktabah_pages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maktabah_translations" ADD CONSTRAINT "maktabah_translations_generated_by_users_id_fk" FOREIGN KEY ("generated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "maktabah_books_slug_idx" ON "maktabah_books" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "maktabah_books_shamela_idx" ON "maktabah_books" USING btree ("shamela_book_id");--> statement-breakpoint
CREATE UNIQUE INDEX "maktabah_books_turath_idx" ON "maktabah_books" USING btree ("turath_book_id");--> statement-breakpoint
CREATE INDEX "maktabah_books_category_idx" ON "maktabah_books" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "maktabah_books_arabic_norm_idx" ON "maktabah_books" USING btree ("arabic_normalized");--> statement-breakpoint
CREATE INDEX "maktabah_books_author_ulama_idx" ON "maktabah_books" USING btree ("author_ulama_id");--> statement-breakpoint
CREATE UNIQUE INDEX "maktabah_cat_shamela_idx" ON "maktabah_categories" USING btree ("shamela_category_id");--> statement-breakpoint
CREATE UNIQUE INDEX "maktabah_cat_slug_idx" ON "maktabah_categories" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "maktabah_pages_unique_idx" ON "maktabah_pages" USING btree ("book_id","volume_number","page_number");--> statement-breakpoint
CREATE INDEX "maktabah_pages_book_idx" ON "maktabah_pages" USING btree ("book_id");--> statement-breakpoint
CREATE INDEX "maktabah_sync_jobs_book_idx" ON "maktabah_sync_jobs" USING btree ("book_id","status");--> statement-breakpoint
CREATE INDEX "maktabah_toc_book_sort_idx" ON "maktabah_toc" USING btree ("book_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "maktabah_trans_unique_idx" ON "maktabah_translations" USING btree ("page_id","style","target_lang");--> statement-breakpoint
CREATE INDEX "maktabah_trans_page_idx" ON "maktabah_translations" USING btree ("page_id");