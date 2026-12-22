ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'pembaca';
--> statement-breakpoint
INSERT INTO "roles" ("id", "slug", "name", "level", "description", "is_system")
VALUES (
  'role-pembaca',
  'pembaca',
  'Pembaca / Anggota Umum',
  10,
  'Akun umum untuk bookmark, stabilo, favorit, rak unduhan offline, dan catatan baca kitab.',
  true
)
ON CONFLICT ("id") DO UPDATE SET
  "name" = EXCLUDED."name",
  "level" = EXCLUDED."level",
  "description" = EXCLUDED."description",
  "is_system" = EXCLUDED."is_system";
