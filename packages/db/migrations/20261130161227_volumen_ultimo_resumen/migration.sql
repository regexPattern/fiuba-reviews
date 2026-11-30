-- El UPDATE se agregó a mano: los valores existentes son cantidades de comentarios, no volúmenes.
-- Los resúmenes se conservan hasta que se regeneren.
ALTER TABLE "docente" RENAME COLUMN "comentarios_ultimo_resumen" TO "volumen_ultimo_resumen";--> statement-breakpoint
ALTER TABLE "docente" ALTER COLUMN "volumen_ultimo_resumen" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "docente" ALTER COLUMN "volumen_ultimo_resumen" DROP NOT NULL;--> statement-breakpoint
UPDATE "docente" SET "volumen_ultimo_resumen" = NULL;
