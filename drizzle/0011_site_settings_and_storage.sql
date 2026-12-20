CREATE TYPE "public"."storage_driver" AS ENUM('local', 'r2');--> statement-breakpoint
CREATE TABLE "site_settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"updated_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "storage_configs" (
	"id" text PRIMARY KEY NOT NULL,
	"active_driver" "storage_driver" DEFAULT 'local' NOT NULL,
	"r2_account_id" text,
	"r2_bucket_name" text,
	"r2_public_base_url" text,
	"r2_access_key_id" text,
	"r2_secret_encrypted" text,
	"r2_secret_iv" text,
	"r2_secret_auth_tag" text,
	"r2_secret_masked" text,
	"webp_quality" integer DEFAULT 84 NOT NULL,
	"max_upload_mb" integer DEFAULT 15 NOT NULL,
	"auto_fallback_local" boolean DEFAULT true NOT NULL,
	"updated_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "storage_configs" ADD CONSTRAINT "storage_configs_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;