-- Additive migration: Studio Tahqiq & Kodikologi Pro (Unified Editor, Apparatus Criticus, Regions, Codicology)

ALTER TABLE "digitization_projects"
  ADD COLUMN IF NOT EXISTS "codicology_json" jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS "witnesses_json" jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE "digitization_pages"
  ADD COLUMN IF NOT EXISTS "unified_text_ar" text,
  ADD COLUMN IF NOT EXISTS "raw_ocr_snapshot" text,
  ADD COLUMN IF NOT EXISTS "catchword_ar" text,
  ADD COLUMN IF NOT EXISTS "apparatus_notes" jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS "region_annotations" jsonb NOT NULL DEFAULT '[]'::jsonb;
