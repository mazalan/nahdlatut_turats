CREATE TABLE IF NOT EXISTS "archive_settings" (
	"id" text PRIMARY KEY DEFAULT 'default' NOT NULL,
	"max_file_size_mb" integer DEFAULT 50 NOT NULL,
	"preview_webp_quality" integer DEFAULT 92 NOT NULL,
	"preview_max_px" integer DEFAULT 3200 NOT NULL,
	"team_min_role_level" integer DEFAULT 50 NOT NULL,
	"trash_retention_days" integer DEFAULT 30 NOT NULL,
	"allow_contributor_upload" boolean DEFAULT true NOT NULL,
	"updated_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "archive_folders" (
	"id" text PRIMARY KEY NOT NULL,
	"parent_id" text,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"owner_id" text NOT NULL,
	"visibility" text DEFAULT 'private' NOT NULL,
	"min_role_level" integer,
	"province_id" text,
	"regency_id" text,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "archive_items" (
	"id" text PRIMARY KEY NOT NULL,
	"folder_id" text,
	"owner_id" text NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"original_file_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"kind" text DEFAULT 'image' NOT NULL,
	"master_key" text NOT NULL,
	"master_size_bytes" integer NOT NULL,
	"master_sha256" text NOT NULL,
	"preview_key" text,
	"preview_size_bytes" integer,
	"thumb_key" text,
	"thumb_size_bytes" integer,
	"storage_driver" text DEFAULT 'local' NOT NULL,
	"width" integer,
	"height" integer,
	"blur_data_url" text,
	"captured_at" timestamp with time zone,
	"exif_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"object_type" text DEFAULT 'manuscript' NOT NULL,
	"script_type" text DEFAULT 'arab' NOT NULL,
	"curation_status" text DEFAULT 'draft' NOT NULL,
	"collector_name" text,
	"estimated_period" text,
	"found_date" text,
	"province_id" text,
	"regency_id" text,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"search_normalized" text DEFAULT '' NOT NULL,
	"visibility" text DEFAULT 'private' NOT NULL,
	"min_role_level" integer,
	"deleted_at" timestamp with time zone,
	"deleted_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "archive_shares" (
	"id" text PRIMARY KEY NOT NULL,
	"target_type" text NOT NULL,
	"target_id" text NOT NULL,
	"subject_type" text NOT NULL,
	"subject_id" text NOT NULL,
	"permission" text DEFAULT 'view' NOT NULL,
	"granted_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "archive_settings" ADD CONSTRAINT "archive_settings_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "archive_folders" ADD CONSTRAINT "archive_folders_parent_id_archive_folders_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."archive_folders"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "archive_folders" ADD CONSTRAINT "archive_folders_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "archive_items" ADD CONSTRAINT "archive_items_folder_id_archive_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."archive_folders"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "archive_items" ADD CONSTRAINT "archive_items_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "archive_items" ADD CONSTRAINT "archive_items_deleted_by_users_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "archive_shares" ADD CONSTRAINT "archive_shares_granted_by_users_id_fk" FOREIGN KEY ("granted_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "archive_folders_parent_idx" ON "archive_folders" ("parent_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "archive_folders_owner_idx" ON "archive_folders" ("owner_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "archive_folders_visibility_idx" ON "archive_folders" ("visibility");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "archive_folders_deleted_idx" ON "archive_folders" ("deleted_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "archive_items_folder_idx" ON "archive_items" ("folder_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "archive_items_owner_idx" ON "archive_items" ("owner_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "archive_items_visibility_idx" ON "archive_items" ("visibility");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "archive_items_status_idx" ON "archive_items" ("curation_status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "archive_items_object_type_idx" ON "archive_items" ("object_type");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "archive_items_script_type_idx" ON "archive_items" ("script_type");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "archive_items_deleted_idx" ON "archive_items" ("deleted_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "archive_items_sha256_idx" ON "archive_items" ("master_sha256");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "archive_items_created_idx" ON "archive_items" ("created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "archive_items_province_idx" ON "archive_items" ("province_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "archive_shares_unique_idx" ON "archive_shares" ("target_type", "target_id", "subject_type", "subject_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "archive_shares_target_idx" ON "archive_shares" ("target_type", "target_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "archive_shares_subject_idx" ON "archive_shares" ("subject_type", "subject_id");
--> statement-breakpoint
INSERT INTO "archive_settings" ("id") VALUES ('default') ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
INSERT INTO "admin_menus" ("id", "parent_id", "slug", "label", "icon", "route_path", "sort_order", "is_visible", "is_active")
VALUES ('menu-arsip', 'menu-group-turats', 'arsip', 'Brankas Arsip & Temuan', 'folder-lock', '/admin/arsip', 36, true, true)
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
INSERT INTO "role_menu_permissions" ("id", "role_id", "menu_id", "can_view", "can_create", "can_update", "can_delete", "can_publish", "can_verify", "can_export")
VALUES
  ('perm-role-super-admin-menu-arsip', 'role-super-admin', 'menu-arsip', true, true, true, true, true, true, true),
  ('perm-role-admin-menu-arsip', 'role-admin', 'menu-arsip', true, true, true, true, true, true, true),
  ('perm-role-editor-menu-arsip', 'role-editor', 'menu-arsip', true, true, true, false, false, true, true),
  ('perm-role-pustakawan-menu-arsip', 'role-pustakawan', 'menu-arsip', true, true, true, true, true, true, true),
  ('perm-role-admin-store-menu-arsip', 'role-admin-store', 'menu-arsip', true, true, true, false, false, false, false),
  ('perm-role-kontributor-menu-arsip', 'role-kontributor', 'menu-arsip', true, true, true, true, false, false, false)
ON CONFLICT ("role_id", "menu_id") DO NOTHING;
--> statement-breakpoint
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
    EXECUTE 'CREATE INDEX IF NOT EXISTS "archive_items_search_trgm_idx" ON "archive_items" USING gin ("search_normalized" gin_trgm_ops)';
  END IF;
END $$;
