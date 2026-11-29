/* Esquema de la base antes de pasar a drizzle-kit, tal como estaba en producción. */
CREATE EXTENSION IF NOT EXISTS unaccent;
--> statement-breakpoint
CREATE TABLE "calificacion_dolly" (
	"codigo" serial PRIMARY KEY,
	"codigo_docente" uuid NOT NULL,
	"acepta_critica" numeric(2,1) NOT NULL,
	"asistencia" numeric(2,1) NOT NULL,
	"buen_trato" numeric(2,1) NOT NULL,
	"claridad" numeric(2,1) NOT NULL,
	"clase_organizada" numeric(2,1) NOT NULL,
	"cumple_horarios" numeric(2,1) NOT NULL,
	"fomenta_participacion" numeric(2,1) NOT NULL,
	"panorama_amplio" numeric(2,1) NOT NULL,
	"responde_mails" numeric(2,1) NOT NULL,
	"fecha_creacion" timestamp with time zone DEFAULT (now() AT TIME ZONE 'America/Argentina/Buenos_Aires'::text),
	CONSTRAINT "calificacion_dolly_acepta_critica_check" CHECK (((acepta_critica >= (1)::numeric) AND (acepta_critica <= (5)::numeric))),
	CONSTRAINT "calificacion_dolly_asistencia_check" CHECK (((asistencia >= (1)::numeric) AND (asistencia <= (5)::numeric))),
	CONSTRAINT "calificacion_dolly_buen_trato_check" CHECK (((buen_trato >= (1)::numeric) AND (buen_trato <= (5)::numeric))),
	CONSTRAINT "calificacion_dolly_claridad_check" CHECK (((claridad >= (1)::numeric) AND (claridad <= (5)::numeric))),
	CONSTRAINT "calificacion_dolly_clase_organizada_check" CHECK (((clase_organizada >= (1)::numeric) AND (clase_organizada <= (5)::numeric))),
	CONSTRAINT "calificacion_dolly_cumple_horarios_check" CHECK (((cumple_horarios >= (1)::numeric) AND (cumple_horarios <= (5)::numeric))),
	CONSTRAINT "calificacion_dolly_fomenta_participacion_check" CHECK (((fomenta_participacion >= (1)::numeric) AND (fomenta_participacion <= (5)::numeric))),
	CONSTRAINT "calificacion_dolly_panorama_amplio_check" CHECK (((panorama_amplio >= (1)::numeric) AND (panorama_amplio <= (5)::numeric))),
	CONSTRAINT "calificacion_dolly_responde_mails_check" CHECK (((responde_mails >= (1)::numeric) AND (responde_mails <= (5)::numeric)))
);
--> statement-breakpoint
CREATE TABLE "carrera" (
	"codigo" serial PRIMARY KEY,
	"nombre" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "catedra" (
	"codigo" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"codigo_materia" text NOT NULL,
	"activa" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "catedra_docente" (
	"codigo_catedra" uuid,
	"codigo_docente" uuid,
	CONSTRAINT "catedra_docente_pkey" PRIMARY KEY("codigo_catedra","codigo_docente")
);
--> statement-breakpoint
CREATE TABLE "comentario" (
	"codigo" serial PRIMARY KEY,
	"codigo_docente" uuid NOT NULL,
	"codigo_cuatrimestre" integer NOT NULL,
	"contenido" text NOT NULL,
	"es_de_dolly" boolean DEFAULT false NOT NULL,
	"fecha_creacion" timestamp with time zone DEFAULT (now() AT TIME ZONE 'America/Argentina/Buenos_Aires'::text),
	"codigo_calificacion_dolly" integer
);
--> statement-breakpoint
CREATE TABLE "cuatrimestre" (
	"codigo" serial PRIMARY KEY,
	"numero" smallint NOT NULL,
	"anio" smallint NOT NULL,
	CONSTRAINT "cuatrimestre_numero_check" CHECK ((numero = ANY (ARRAY[1, 2])))
);
--> statement-breakpoint
CREATE TABLE "docente" (
	"codigo" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"nombre" text NOT NULL,
	"codigo_materia" text NOT NULL,
	"resumen_comentarios" text,
	"comentarios_ultimo_resumen" integer DEFAULT 0 NOT NULL,
	"nombre_siu" text,
	"rol" text
);
--> statement-breakpoint
CREATE TABLE "equivalencia" (
	"codigo_materia_plan_vigente" text,
	"codigo_materia_plan_anterior" text,
	CONSTRAINT "equivalencia_pkey" PRIMARY KEY("codigo_materia_plan_vigente","codigo_materia_plan_anterior"),
	CONSTRAINT "equivalencia_check" CHECK ((codigo_materia_plan_vigente <> codigo_materia_plan_anterior))
);
--> statement-breakpoint
CREATE TABLE "materia" (
	"codigo" text PRIMARY KEY,
	"nombre" text NOT NULL,
	"cuatrimestre_ultima_actualizacion" integer
);
--> statement-breakpoint
CREATE TABLE "oferta_comisiones" (
	"codigo_carrera" integer,
	"codigo_cuatrimestre" integer,
	"contenido" jsonb NOT NULL,
	CONSTRAINT "oferta_comisiones_pkey" PRIMARY KEY("codigo_carrera","codigo_cuatrimestre")
);
--> statement-breakpoint
CREATE TABLE "oferta_comisiones_raw" (
	"codigo_carrera" integer,
	"codigo_cuatrimestre" integer,
	"contenido" text NOT NULL,
	CONSTRAINT "oferta_comisiones_raw_pkey" PRIMARY KEY("codigo_carrera","codigo_cuatrimestre")
);
--> statement-breakpoint
CREATE TABLE "plan" (
	"codigo" serial PRIMARY KEY,
	"codigo_carrera" integer NOT NULL,
	"anio" smallint NOT NULL,
	"esta_vigente" boolean NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plan_materia" (
	"codigo_plan" integer,
	"codigo_materia" text,
	"es_electiva" boolean NOT NULL,
	CONSTRAINT "plan_materia_pkey" PRIMARY KEY("codigo_plan","codigo_materia")
);
--> statement-breakpoint
CREATE TABLE "prioridad_rol" (
	"rol" text PRIMARY KEY,
	"prioridad" integer NOT NULL,
	CONSTRAINT "prioridad_rol_prioridad_check" CHECK (((prioridad >= 1) AND (prioridad <= 10)))
);
--> statement-breakpoint
CREATE INDEX "calificacion_dolly_codigo_docente_idx" ON "calificacion_dolly" ("codigo_docente");--> statement-breakpoint
CREATE INDEX "comentario_codigo_docente_idx" ON "comentario" ("codigo_docente");--> statement-breakpoint
ALTER TABLE "calificacion_dolly" ADD CONSTRAINT "calificacion_dolly_codigo_docente_fkey" FOREIGN KEY ("codigo_docente") REFERENCES "docente"("codigo");--> statement-breakpoint
ALTER TABLE "catedra" ADD CONSTRAINT "catedra_codigo_materia_fkey" FOREIGN KEY ("codigo_materia") REFERENCES "materia"("codigo") ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "catedra_docente" ADD CONSTRAINT "catedra_docente_codigo_catedra_fkey" FOREIGN KEY ("codigo_catedra") REFERENCES "catedra"("codigo") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "catedra_docente" ADD CONSTRAINT "catedra_docente_codigo_docente_fkey" FOREIGN KEY ("codigo_docente") REFERENCES "docente"("codigo");--> statement-breakpoint
ALTER TABLE "comentario" ADD CONSTRAINT "comentario_codigo_calificacion_dolly_fkey" FOREIGN KEY ("codigo_calificacion_dolly") REFERENCES "calificacion_dolly"("codigo") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "comentario" ADD CONSTRAINT "comentario_codigo_cuatrimestre_fkey" FOREIGN KEY ("codigo_cuatrimestre") REFERENCES "cuatrimestre"("codigo");--> statement-breakpoint
ALTER TABLE "comentario" ADD CONSTRAINT "comentario_codigo_docente_fkey" FOREIGN KEY ("codigo_docente") REFERENCES "docente"("codigo");--> statement-breakpoint
ALTER TABLE "docente" ADD CONSTRAINT "docente_codigo_materia_fkey" FOREIGN KEY ("codigo_materia") REFERENCES "materia"("codigo");--> statement-breakpoint
ALTER TABLE "equivalencia" ADD CONSTRAINT "equivalencia_codigo_materia_plan_anterior_fkey" FOREIGN KEY ("codigo_materia_plan_anterior") REFERENCES "materia"("codigo");--> statement-breakpoint
ALTER TABLE "equivalencia" ADD CONSTRAINT "equivalencia_codigo_materia_plan_vigente_fkey" FOREIGN KEY ("codigo_materia_plan_vigente") REFERENCES "materia"("codigo") ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "materia" ADD CONSTRAINT "materia_cuatrimestre_ultima_actualizacion_fkey" FOREIGN KEY ("cuatrimestre_ultima_actualizacion") REFERENCES "cuatrimestre"("codigo");--> statement-breakpoint
ALTER TABLE "oferta_comisiones" ADD CONSTRAINT "oferta_comisiones_codigo_carrera_fkey" FOREIGN KEY ("codigo_carrera") REFERENCES "carrera"("codigo");--> statement-breakpoint
ALTER TABLE "oferta_comisiones" ADD CONSTRAINT "oferta_comisiones_codigo_cuatrimestre_fkey" FOREIGN KEY ("codigo_cuatrimestre") REFERENCES "cuatrimestre"("codigo");--> statement-breakpoint
ALTER TABLE "oferta_comisiones_raw" ADD CONSTRAINT "oferta_comisiones_raw_codigo_carrera_fkey" FOREIGN KEY ("codigo_carrera") REFERENCES "carrera"("codigo");--> statement-breakpoint
ALTER TABLE "oferta_comisiones_raw" ADD CONSTRAINT "oferta_comisiones_raw_codigo_cuatrimestre_fkey" FOREIGN KEY ("codigo_cuatrimestre") REFERENCES "cuatrimestre"("codigo");--> statement-breakpoint
ALTER TABLE "plan" ADD CONSTRAINT "plan_codigo_carrera_fkey" FOREIGN KEY ("codigo_carrera") REFERENCES "carrera"("codigo");--> statement-breakpoint
ALTER TABLE "plan_materia" ADD CONSTRAINT "plan_materia_codigo_materia_fkey" FOREIGN KEY ("codigo_materia") REFERENCES "materia"("codigo") ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "plan_materia" ADD CONSTRAINT "plan_materia_codigo_plan_fkey" FOREIGN KEY ("codigo_plan") REFERENCES "plan"("codigo");
