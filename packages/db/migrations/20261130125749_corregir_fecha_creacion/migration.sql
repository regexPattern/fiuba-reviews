-- El default anterior convertía now() a la hora de Buenos Aires, y Postgres la volvía a guardar
-- como si fuera UTC, así que las fechas quedaron 3 horas antes de lo real. Argentina no tiene
-- horario de verano desde 2009, por lo que el corrimiento es el mismo en todas las filas.
ALTER TABLE "comentario" ALTER COLUMN "fecha_creacion" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "calificacion_dolly" ALTER COLUMN "fecha_creacion" SET DEFAULT now();--> statement-breakpoint
UPDATE "comentario" SET "fecha_creacion" = "fecha_creacion" + interval '3 hours'
WHERE "fecha_creacion" IS NOT NULL;--> statement-breakpoint
UPDATE "calificacion_dolly" SET "fecha_creacion" = "fecha_creacion" + interval '3 hours'
WHERE "fecha_creacion" IS NOT NULL;
