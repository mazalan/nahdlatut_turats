CREATE TYPE "public"."user_role" AS ENUM('super_admin', 'admin', 'editor', 'pustakawan', 'admin_store', 'kontributor');--> statement-breakpoint
CREATE TYPE "public"."content_type" AS ENUM('artikel', 'berita', 'resensi', 'kajian_sanad');--> statement-breakpoint
CREATE TYPE "public"."post_status" AS ENUM('draft', 'review', 'revision', 'published');--> statement-breakpoint
CREATE TYPE "public"."access_level" AS ENUM('public', 'researcher');--> statement-breakpoint
CREATE TYPE "public"."manuscript_status" AS ENUM('pending', 'verified', 'restoration', 'digital');--> statement-breakpoint
CREATE TYPE "public"."script_type" AS ENUM('pegon', 'arab', 'jawi', 'carakan');--> statement-breakpoint
CREATE TYPE "public"."application_status" AS ENUM('pending', 'review', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."event_type" AS ENUM('webinar', 'workshop', 'festival');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('unpaid', 'paid', 'refunded');--> statement-breakpoint
CREATE TYPE "public"."shipping_status" AS ENUM('pending', 'packed', 'shipped', 'delivered');--> statement-breakpoint
CREATE TABLE "admin_menus" (
	"id" text PRIMARY KEY NOT NULL,
	"parent_id" text,
	"slug" text NOT NULL,
	"label" text NOT NULL,
	"icon" text DEFAULT 'circle' NOT NULL,
	"route_path" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_visible" boolean DEFAULT true NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "role_menu_permissions" (
	"id" text PRIMARY KEY NOT NULL,
	"role_id" text NOT NULL,
	"menu_id" text NOT NULL,
	"can_view" boolean DEFAULT false NOT NULL,
	"can_create" boolean DEFAULT false NOT NULL,
	"can_update" boolean DEFAULT false NOT NULL,
	"can_delete" boolean DEFAULT false NOT NULL,
	"can_publish" boolean DEFAULT false NOT NULL,
	"can_verify" boolean DEFAULT false NOT NULL,
	"can_export" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "roles" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"level" integer DEFAULT 10 NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"is_system" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"actor_id" text,
	"action" text NOT NULL,
	"target_type" text NOT NULL,
	"target_id" text,
	"metadata" text,
	"ip_address" text,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "two_factor" (
	"id" text PRIMARY KEY NOT NULL,
	"secret" text NOT NULL,
	"backup_codes" text NOT NULL,
	"user_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"role" "user_role" DEFAULT 'kontributor' NOT NULL,
	"role_id" text,
	"two_factor_enabled" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "verifications" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "districts" (
	"id" text PRIMARY KEY NOT NULL,
	"regency_id" text NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "provinces" (
	"id" text PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "regencies" (
	"id" text PRIMARY KEY NOT NULL,
	"province_id" text NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "villages" (
	"id" text PRIMARY KEY NOT NULL,
	"district_id" text NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ulama" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"full_name" text NOT NULL,
	"arabic_name" text,
	"epithet" text,
	"birth_year" integer,
	"death_year" integer,
	"hijri_span" text,
	"pesantren_name" text,
	"province_id" text,
	"regency_id" text,
	"district_id" text,
	"village_id" text,
	"primary_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"bio_html" text DEFAULT '' NOT NULL,
	"portrait_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ulama_sanad" (
	"id" text PRIMARY KEY NOT NULL,
	"teacher_ulama_id" text NOT NULL,
	"student_ulama_id" text NOT NULL,
	"sanad_field" text NOT NULL,
	"source_note" text
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"type" "content_type" NOT NULL
);
--> statement-breakpoint
CREATE TABLE "posts" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"category_id" text NOT NULL,
	"author_id" text NOT NULL,
	"reviewer_id" text,
	"title" text NOT NULL,
	"excerpt" text NOT NULL,
	"body_html" text NOT NULL,
	"cover_key" text,
	"status" "post_status" DEFAULT 'draft' NOT NULL,
	"meta" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "manuscript_pages" (
	"id" text PRIMARY KEY NOT NULL,
	"manuscript_id" text NOT NULL,
	"page_number" integer NOT NULL,
	"image_key" text NOT NULL,
	"transcription_arab" text,
	"transliteration_latin" text,
	"translation_id" text,
	"tahqiq_note" text
);
--> statement-breakpoint
CREATE TABLE "manuscripts" (
	"id" text PRIMARY KEY NOT NULL,
	"inventory_code" text NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"arabic_title" text,
	"author_ulama_id" text,
	"collection_owner" text NOT NULL,
	"script_type" "script_type" NOT NULL,
	"material" text NOT NULL,
	"dimensions" text,
	"ink_notes" text,
	"colophon" text,
	"physical_condition" text NOT NULL,
	"status" "manuscript_status" DEFAULT 'pending' NOT NULL,
	"access_level" "access_level" DEFAULT 'public' NOT NULL,
	"total_pages" integer DEFAULT 0 NOT NULL,
	"cover_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contributor_applications" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text,
	"full_name" text NOT NULL,
	"email" text NOT NULL,
	"expertise" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"scripts_readable" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"affiliation" text NOT NULL,
	"focus_region" text,
	"motivation" text NOT NULL,
	"sample_file_key" text,
	"status" "application_status" DEFAULT 'pending' NOT NULL,
	"reviewer_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"type" "event_type" NOT NULL,
	"start_at" timestamp with time zone NOT NULL,
	"location" text NOT NULL,
	"quota" integer DEFAULT 0 NOT NULL,
	"is_open" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" text PRIMARY KEY NOT NULL,
	"order_id" text NOT NULL,
	"product_id" text NOT NULL,
	"variant_label" text NOT NULL,
	"quantity" integer NOT NULL,
	"unit_price" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" text PRIMARY KEY NOT NULL,
	"order_code" text NOT NULL,
	"user_id" text,
	"customer_name" text NOT NULL,
	"customer_email" text NOT NULL,
	"total_amount" integer NOT NULL,
	"payment_status" "payment_status" DEFAULT 'unpaid' NOT NULL,
	"shipping_status" "shipping_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"category" text NOT NULL,
	"price" integer NOT NULL,
	"stock" integer DEFAULT 0 NOT NULL,
	"variants" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"cover_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "team_members" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"role_title" text NOT NULL,
	"division" text NOT NULL,
	"photo_key" text,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "admin_menus" ADD CONSTRAINT "admin_menus_parent_id_admin_menus_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."admin_menus"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_menu_permissions" ADD CONSTRAINT "role_menu_permissions_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_menu_permissions" ADD CONSTRAINT "role_menu_permissions_menu_id_admin_menus_id_fk" FOREIGN KEY ("menu_id") REFERENCES "public"."admin_menus"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "two_factor" ADD CONSTRAINT "two_factor_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "districts" ADD CONSTRAINT "districts_regency_id_regencies_id_fk" FOREIGN KEY ("regency_id") REFERENCES "public"."regencies"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "regencies" ADD CONSTRAINT "regencies_province_id_provinces_id_fk" FOREIGN KEY ("province_id") REFERENCES "public"."provinces"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "villages" ADD CONSTRAINT "villages_district_id_districts_id_fk" FOREIGN KEY ("district_id") REFERENCES "public"."districts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ulama" ADD CONSTRAINT "ulama_province_id_provinces_id_fk" FOREIGN KEY ("province_id") REFERENCES "public"."provinces"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ulama" ADD CONSTRAINT "ulama_regency_id_regencies_id_fk" FOREIGN KEY ("regency_id") REFERENCES "public"."regencies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ulama" ADD CONSTRAINT "ulama_district_id_districts_id_fk" FOREIGN KEY ("district_id") REFERENCES "public"."districts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ulama" ADD CONSTRAINT "ulama_village_id_villages_id_fk" FOREIGN KEY ("village_id") REFERENCES "public"."villages"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ulama_sanad" ADD CONSTRAINT "ulama_sanad_teacher_ulama_id_ulama_id_fk" FOREIGN KEY ("teacher_ulama_id") REFERENCES "public"."ulama"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ulama_sanad" ADD CONSTRAINT "ulama_sanad_student_ulama_id_ulama_id_fk" FOREIGN KEY ("student_ulama_id") REFERENCES "public"."ulama"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_reviewer_id_users_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manuscript_pages" ADD CONSTRAINT "manuscript_pages_manuscript_id_manuscripts_id_fk" FOREIGN KEY ("manuscript_id") REFERENCES "public"."manuscripts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manuscripts" ADD CONSTRAINT "manuscripts_author_ulama_id_ulama_id_fk" FOREIGN KEY ("author_ulama_id") REFERENCES "public"."ulama"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contributor_applications" ADD CONSTRAINT "contributor_applications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "admin_menus_slug_idx" ON "admin_menus" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "admin_menus_parent_idx" ON "admin_menus" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "admin_menus_sort_idx" ON "admin_menus" USING btree ("sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "role_menu_perm_unique_idx" ON "role_menu_permissions" USING btree ("role_id","menu_id");--> statement-breakpoint
CREATE INDEX "role_menu_perm_role_idx" ON "role_menu_permissions" USING btree ("role_id");--> statement-breakpoint
CREATE INDEX "role_menu_perm_menu_idx" ON "role_menu_permissions" USING btree ("menu_id");--> statement-breakpoint
CREATE UNIQUE INDEX "roles_slug_idx" ON "roles" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "roles_level_idx" ON "roles" USING btree ("level");--> statement-breakpoint
CREATE INDEX "accounts_user_id_idx" ON "accounts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "audit_logs_actor_id_idx" ON "audit_logs" USING btree ("actor_id");--> statement-breakpoint
CREATE INDEX "audit_logs_action_idx" ON "audit_logs" USING btree ("action");--> statement-breakpoint
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "sessions_token_idx" ON "sessions" USING btree ("token");--> statement-breakpoint
CREATE INDEX "sessions_user_id_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sessions_expires_at_idx" ON "sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "two_factor_user_id_idx" ON "two_factor" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");--> statement-breakpoint
CREATE INDEX "users_role_idx" ON "users" USING btree ("role");--> statement-breakpoint
CREATE INDEX "users_role_id_idx" ON "users" USING btree ("role_id");--> statement-breakpoint
CREATE INDEX "users_active_idx" ON "users" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "verifications_identifier_idx" ON "verifications" USING btree ("identifier");--> statement-breakpoint
CREATE UNIQUE INDEX "districts_code_idx" ON "districts" USING btree ("code");--> statement-breakpoint
CREATE INDEX "districts_regency_id_idx" ON "districts" USING btree ("regency_id");--> statement-breakpoint
CREATE UNIQUE INDEX "provinces_code_idx" ON "provinces" USING btree ("code");--> statement-breakpoint
CREATE INDEX "provinces_name_idx" ON "provinces" USING btree ("name");--> statement-breakpoint
CREATE UNIQUE INDEX "regencies_code_idx" ON "regencies" USING btree ("code");--> statement-breakpoint
CREATE INDEX "regencies_province_id_idx" ON "regencies" USING btree ("province_id");--> statement-breakpoint
CREATE UNIQUE INDEX "villages_code_idx" ON "villages" USING btree ("code");--> statement-breakpoint
CREATE INDEX "villages_district_id_idx" ON "villages" USING btree ("district_id");--> statement-breakpoint
CREATE UNIQUE INDEX "ulama_slug_idx" ON "ulama" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "ulama_province_idx" ON "ulama" USING btree ("province_id");--> statement-breakpoint
CREATE INDEX "ulama_regency_idx" ON "ulama" USING btree ("regency_id");--> statement-breakpoint
CREATE INDEX "ulama_district_idx" ON "ulama" USING btree ("district_id");--> statement-breakpoint
CREATE INDEX "ulama_village_idx" ON "ulama" USING btree ("village_id");--> statement-breakpoint
CREATE INDEX "ulama_death_year_idx" ON "ulama" USING btree ("death_year");--> statement-breakpoint
CREATE INDEX "ulama_sanad_teacher_idx" ON "ulama_sanad" USING btree ("teacher_ulama_id");--> statement-breakpoint
CREATE INDEX "ulama_sanad_student_idx" ON "ulama_sanad" USING btree ("student_ulama_id");--> statement-breakpoint
CREATE UNIQUE INDEX "categories_slug_idx" ON "categories" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "categories_type_idx" ON "categories" USING btree ("type");--> statement-breakpoint
CREATE UNIQUE INDEX "posts_slug_idx" ON "posts" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "posts_category_status_idx" ON "posts" USING btree ("category_id","status");--> statement-breakpoint
CREATE INDEX "posts_author_id_idx" ON "posts" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "posts_published_at_idx" ON "posts" USING btree ("published_at");--> statement-breakpoint
CREATE UNIQUE INDEX "manuscript_page_unique_idx" ON "manuscript_pages" USING btree ("manuscript_id","page_number");--> statement-breakpoint
CREATE UNIQUE INDEX "manuscripts_code_idx" ON "manuscripts" USING btree ("inventory_code");--> statement-breakpoint
CREATE UNIQUE INDEX "manuscripts_slug_idx" ON "manuscripts" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "manuscripts_author_idx" ON "manuscripts" USING btree ("author_ulama_id");--> statement-breakpoint
CREATE INDEX "manuscripts_status_idx" ON "manuscripts" USING btree ("status");--> statement-breakpoint
CREATE INDEX "manuscripts_script_idx" ON "manuscripts" USING btree ("script_type");--> statement-breakpoint
CREATE INDEX "contrib_apps_status_idx" ON "contributor_applications" USING btree ("status");--> statement-breakpoint
CREATE INDEX "contrib_apps_user_idx" ON "contributor_applications" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "events_slug_idx" ON "events" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "events_start_at_idx" ON "events" USING btree ("start_at");--> statement-breakpoint
CREATE INDEX "order_items_order_idx" ON "order_items" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "orders_code_idx" ON "orders" USING btree ("order_code");--> statement-breakpoint
CREATE INDEX "orders_user_idx" ON "orders" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "orders_created_at_idx" ON "orders" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "products_slug_idx" ON "products" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "products_category_idx" ON "products" USING btree ("category");--> statement-breakpoint
CREATE INDEX "team_division_order_idx" ON "team_members" USING btree ("division","sort_order");