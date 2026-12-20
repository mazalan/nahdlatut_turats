CREATE TYPE "public"."digitization_page_status" AS ENUM('queued', 'processing', 'ocr_done', 'reviewed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."digitization_project_status" AS ENUM('draft', 'processing', 'reviewing', 'published');--> statement-breakpoint
CREATE TYPE "public"."digitization_script_type" AS ENUM('arab', 'pegon', 'jawi');--> statement-breakpoint
ALTER TYPE "public"."ai_feature" ADD VALUE 'ocr';--> statement-breakpoint
CREATE TABLE "digitization_pages" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"page_number" integer NOT NULL,
	"image_r2_key" text NOT NULL,
	"image_url" text NOT NULL,
	"status" "digitization_page_status" DEFAULT 'queued' NOT NULL,
	"heading_ar" text,
	"matan_ar" text,
	"syarah_ar" text,
	"footnotes_ar" text,
	"uncertain_words" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"ocr_model_used" text,
	"error_message" text,
	"reviewed_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "digitization_projects" (
	"id" text PRIMARY KEY NOT NULL,
	"title_ar" text NOT NULL,
	"title_latin" text NOT NULL,
	"author_name_ar" text NOT NULL,
	"author_name_latin" text NOT NULL,
	"category_id" text NOT NULL,
	"script_type" "digitization_script_type" DEFAULT 'arab' NOT NULL,
	"edition_info" text,
	"status" "digitization_project_status" DEFAULT 'draft' NOT NULL,
	"total_pages" integer DEFAULT 0 NOT NULL,
	"processed_pages" integer DEFAULT 0 NOT NULL,
	"reviewed_pages" integer DEFAULT 0 NOT NULL,
	"published_book_id" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ai_provider_configs" ADD COLUMN "vision_model_name" text;--> statement-breakpoint
ALTER TABLE "digitization_pages" ADD CONSTRAINT "digitization_pages_project_id_digitization_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."digitization_projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "digitization_pages" ADD CONSTRAINT "digitization_pages_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "digitization_projects" ADD CONSTRAINT "digitization_projects_category_id_maktabah_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."maktabah_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "digitization_projects" ADD CONSTRAINT "digitization_projects_published_book_id_maktabah_books_id_fk" FOREIGN KEY ("published_book_id") REFERENCES "public"."maktabah_books"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "digitization_projects" ADD CONSTRAINT "digitization_projects_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "digitization_pages_proj_num_idx" ON "digitization_pages" USING btree ("project_id","page_number");--> statement-breakpoint
CREATE INDEX "digitization_pages_status_idx" ON "digitization_pages" USING btree ("project_id","status");--> statement-breakpoint
CREATE INDEX "digitization_projects_status_idx" ON "digitization_projects" USING btree ("status");--> statement-breakpoint
CREATE INDEX "digitization_projects_category_idx" ON "digitization_projects" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "digitization_projects_created_by_idx" ON "digitization_projects" USING btree ("created_by");