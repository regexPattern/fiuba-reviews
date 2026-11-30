DROP INDEX "docente_codigo_materia_nombre_siu_idx";--> statement-breakpoint
ALTER TABLE "carrera" ADD CONSTRAINT "carrera_nombre_key" UNIQUE("nombre");--> statement-breakpoint
ALTER TABLE "comentario" ADD CONSTRAINT "comentario_codigo_calificacion_dolly_key" UNIQUE("codigo_calificacion_dolly");--> statement-breakpoint
ALTER TABLE "cuatrimestre" ADD CONSTRAINT "cuatrimestre_anio_numero_key" UNIQUE("anio","numero");--> statement-breakpoint
ALTER TABLE "docente" ADD CONSTRAINT "docente_codigo_materia_nombre_siu_key" UNIQUE("codigo_materia","nombre_siu");--> statement-breakpoint
ALTER TABLE "plan" ADD CONSTRAINT "plan_codigo_carrera_anio_key" UNIQUE("codigo_carrera","anio");--> statement-breakpoint
CREATE UNIQUE INDEX "plan_codigo_carrera_vigente_idx" ON "plan" ("codigo_carrera") WHERE vigente;--> statement-breakpoint
ALTER TABLE "docente" ADD CONSTRAINT "docente_rol_fkey" FOREIGN KEY ("rol") REFERENCES "prioridad_rol"("rol") ON UPDATE CASCADE;