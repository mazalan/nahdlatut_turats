ALTER TABLE "maktabah_books"
  ADD COLUMN IF NOT EXISTS "ketab_online_book_id" integer;
--> statement-breakpoint
ALTER TABLE "maktabah_books"
  ADD COLUMN IF NOT EXISTS "default_edition" text DEFAULT 'cet2' NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "maktabah_books_ketab_online_idx"
  ON "maktabah_books" ("ketab_online_book_id");
--> statement-breakpoint
ALTER TABLE "maktabah_pages"
  ADD COLUMN IF NOT EXISTS "edition_code" text DEFAULT 'cet2' NOT NULL;
--> statement-breakpoint
UPDATE "maktabah_pages" p
SET "edition_code" = CASE
  WHEN b."shamela_book_id" IS NOT NULL THEN 'cet1'
  ELSE 'cet2'
END
FROM "maktabah_books" b
WHERE p."book_id" = b."id";
--> statement-breakpoint
DROP INDEX IF EXISTS "maktabah_pages_unique_idx";
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "maktabah_pages_edition_unique_idx"
  ON "maktabah_pages" ("book_id", "edition_code", "volume_number", "page_number");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "maktabah_user_library" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "book_id" text NOT NULL REFERENCES "maktabah_books"("id") ON DELETE cascade,
  "is_favorite" boolean DEFAULT false NOT NULL,
  "is_downloaded" boolean DEFAULT false NOT NULL,
  "preferred_edition" text DEFAULT 'cet2' NOT NULL,
  "last_volume_number" integer DEFAULT 1 NOT NULL,
  "last_page_number" integer DEFAULT 1 NOT NULL,
  "downloaded_at" timestamp with time zone,
  "last_read_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "maktabah_user_lib_unique_idx"
  ON "maktabah_user_library" ("user_id", "book_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "maktabah_user_lib_user_dl_idx"
  ON "maktabah_user_library" ("user_id", "is_downloaded");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "maktabah_user_lib_user_fav_idx"
  ON "maktabah_user_library" ("user_id", "is_favorite");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "maktabah_bookmarks" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "book_id" text NOT NULL REFERENCES "maktabah_books"("id") ON DELETE cascade,
  "edition_code" text DEFAULT 'cet2' NOT NULL,
  "volume_number" integer DEFAULT 1 NOT NULL,
  "page_number" integer NOT NULL,
  "label" text DEFAULT '' NOT NULL,
  "excerpt_ar" text DEFAULT '' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "maktabah_bookmarks_unique_idx"
  ON "maktabah_bookmarks" ("user_id", "book_id", "edition_code", "volume_number", "page_number");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "maktabah_bookmarks_user_book_idx"
  ON "maktabah_bookmarks" ("user_id", "book_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "maktabah_annotations" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "book_id" text NOT NULL REFERENCES "maktabah_books"("id") ON DELETE cascade,
  "edition_code" text DEFAULT 'cet2' NOT NULL,
  "volume_number" integer DEFAULT 1 NOT NULL,
  "page_number" integer NOT NULL,
  "selected_text_ar" text NOT NULL,
  "highlight_color" text DEFAULT 'yellow' NOT NULL,
  "note_text" text DEFAULT '' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "maktabah_annotations_user_page_idx"
  ON "maktabah_annotations" ("user_id", "book_id", "edition_code", "volume_number", "page_number");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "maktabah_annotations_user_created_idx"
  ON "maktabah_annotations" ("user_id", "created_at");
