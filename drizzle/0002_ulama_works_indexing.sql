CREATE TYPE "public"."ulama_work_type" AS ENUM('kitab_cetak', 'manuskrip', 'risalah', 'terjemah');--> statement-breakpoint
CREATE TABLE "ulama_works" (
	"id" text PRIMARY KEY NOT NULL,
	"ulama_id" text NOT NULL,
	"title_latin" text NOT NULL,
	"title_ar" text,
	"arabic_normalized" text,
	"field" text NOT NULL,
	"work_type" "ulama_work_type" DEFAULT 'kitab_cetak' NOT NULL,
	"year_written" text,
	"publisher_info" text,
	"summary" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ulama" ADD COLUMN "arabic_normalized" text;--> statement-breakpoint
ALTER TABLE "ulama" ADD COLUMN "century" integer;--> statement-breakpoint
ALTER TABLE "ulama" ADD COLUMN "index_letter_latin" text;--> statement-breakpoint
ALTER TABLE "ulama" ADD COLUMN "index_letter_arabic" text;--> statement-breakpoint
ALTER TABLE "ulama" ADD COLUMN "is_featured" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "ulama_works" ADD CONSTRAINT "ulama_works_ulama_id_ulama_id_fk" FOREIGN KEY ("ulama_id") REFERENCES "public"."ulama"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ulama_works_ulama_idx" ON "ulama_works" USING btree ("ulama_id");--> statement-breakpoint
CREATE INDEX "ulama_works_field_idx" ON "ulama_works" USING btree ("field");--> statement-breakpoint
CREATE INDEX "ulama_works_type_idx" ON "ulama_works" USING btree ("work_type");--> statement-breakpoint
CREATE INDEX "ulama_works_arabic_norm_idx" ON "ulama_works" USING btree ("arabic_normalized");--> statement-breakpoint
CREATE INDEX "ulama_century_idx" ON "ulama" USING btree ("century");--> statement-breakpoint
CREATE INDEX "ulama_arabic_norm_idx" ON "ulama" USING btree ("arabic_normalized");--> statement-breakpoint
CREATE INDEX "ulama_latin_letter_idx" ON "ulama" USING btree ("index_letter_latin");--> statement-breakpoint
CREATE INDEX "ulama_featured_idx" ON "ulama" USING btree ("is_featured");