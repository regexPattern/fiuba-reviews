ALTER TABLE "docente" ADD COLUMN "fecha_vinculo" timestamp with time zone;--> statement-breakpoint
-- Los vínculos existentes se hicieron en febrero de 2026; antes no había ninguno.
UPDATE "docente" SET "fecha_vinculo" = '2026-02-01T00:00:00-03:00' WHERE "nombre_siu" IS NOT NULL;
