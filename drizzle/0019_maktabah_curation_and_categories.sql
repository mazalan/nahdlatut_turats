ALTER TABLE "maktabah_categories"
  ADD COLUMN IF NOT EXISTS "is_visible" boolean DEFAULT true NOT NULL;
--> statement-breakpoint
ALTER TABLE "maktabah_books"
  ADD COLUMN IF NOT EXISTS "curation_tag" text DEFAULT 'unreviewed' NOT NULL;
--> statement-breakpoint
ALTER TABLE "maktabah_books"
  ADD COLUMN IF NOT EXISTS "curation_note" text DEFAULT '' NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "maktabah_books_curation_tag_idx"
  ON "maktabah_books" ("curation_tag");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "maktabah_curation_settings" (
  "id" text PRIMARY KEY NOT NULL,
  "visibility_mode" text DEFAULT 'show_all' NOT NULL,
  "watchlist_keywords" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
INSERT INTO "maktabah_curation_settings" ("id", "visibility_mode", "watchlist_keywords")
VALUES (
  'default',
  'show_all',
  '["محمد بن عبد الوهاب", "ابن باز", "ابن عثيمين", "الألباني", "الفوزان", "ابن جبرين", "صالح آل الشيخ", "الوادعي", "ربيع المدخلي", "دار العقيدة", "بغية المستفيد"]'::jsonb
)
ON CONFLICT ("id") DO NOTHING;
