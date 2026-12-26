CREATE TABLE "decision_grafias" (
	"codigo_materia" text,
	"grafia_a" text,
	"grafia_b" text,
	"conservada" text,
	CONSTRAINT "decision_grafias_pkey" PRIMARY KEY("codigo_materia","grafia_a","grafia_b"),
	CONSTRAINT "decision_grafias_orden_check" CHECK (((grafia_a COLLATE "C") < (grafia_b COLLATE "C"))),
	CONSTRAINT "decision_grafias_conservada_check" CHECK ((conservada = ANY (ARRAY[grafia_a, grafia_b])))
);
--> statement-breakpoint
ALTER TABLE "decision_grafias" ADD CONSTRAINT "decision_grafias_codigo_materia_fkey" FOREIGN KEY ("codigo_materia") REFERENCES "materia"("codigo") ON UPDATE CASCADE;