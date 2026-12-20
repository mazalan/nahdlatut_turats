-- Additive migration: Multi-profile AI Operations Center + Kitab Nusantara category

ALTER TABLE "ai_provider_configs"
  ADD COLUMN IF NOT EXISTS "preset" text NOT NULL DEFAULT 'custom',
  ADD COLUMN IF NOT EXISTS "fallback_model_name" text,
  ADD COLUMN IF NOT EXISTS "temperature_pct" integer NOT NULL DEFAULT 20,
  ADD COLUMN IF NOT EXISTS "timeout_ms" integer NOT NULL DEFAULT 35000,
  ADD COLUMN IF NOT EXISTS "input_price_cents_per_1m" integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "output_price_cents_per_1m" integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "cached_models" jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS "models_synced_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "enable_translate" boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "enable_diacritize" boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "enable_ocr" boolean NOT NULL DEFAULT true;

ALTER TABLE "ai_usage_logs"
  ADD COLUMN IF NOT EXISTS "latency_ms" integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "status" text NOT NULL DEFAULT 'ok',
  ADD COLUMN IF NOT EXISTS "error_code" text,
  ADD COLUMN IF NOT EXISTS "estimated_cost_micro_usd" integer NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS "ai_usage_created_idx" ON "ai_usage_logs" ("created_at");
CREATE INDEX IF NOT EXISTS "ai_usage_feature_created_idx" ON "ai_usage_logs" ("feature", "created_at");

-- Explicit category for Kitab Nusantara (strictly category-driven, zero auto-tagging)
INSERT INTO "maktabah_categories" ("id", "shamela_category_id", "name_ar", "name_id", "slug", "cover_theme", "sort_order")
VALUES ('mcat-41', 41, 'التراث الإندونيسي', 'Kitab Nusantara', 'kitab-nusantara', 'emerald', 0)
ON CONFLICT ("id") DO NOTHING;
