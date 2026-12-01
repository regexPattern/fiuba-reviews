ALTER TABLE "catedra_docente" ADD COLUMN "rol" text;--> statement-breakpoint
ALTER TABLE "catedra_docente" ADD CONSTRAINT "catedra_docente_rol_fkey" FOREIGN KEY ("rol") REFERENCES "prioridad_rol"("rol") ON UPDATE CASCADE;--> statement-breakpoint
-- No hay historial de roles: cada cátedra hereda el último rol que se guardó del docente.
UPDATE "catedra_docente" cd SET "rol" = d."rol" FROM "docente" d WHERE d."codigo" = cd."codigo_docente";--> statement-breakpoint
-- La vista ordena los docentes de cada cátedra por rol, así que se recrea con el de la cátedra.
DROP MATERIALIZED VIEW "catedra_mostrada";--> statement-breakpoint
CREATE MATERIALIZED VIEW catedra_mostrada AS
SELECT
	mv.codigo AS codigo_materia,
	c.codigo AS codigo_catedra,
	c.codigo_materia AS codigo_materia_catedra,
	string_agg(
		d.nombre, '-' ORDER BY COALESCE(pr.prioridad, 2147483647), d.nombre
	) AS nombre
FROM materia_vigente mv
CROSS JOIN LATERAL unnest(mv.codigos_materias_fuente) AS f (codigo)
JOIN catedra c ON c.codigo_materia = f.codigo AND (mv.usa_equivalencias OR c.activa)
JOIN catedra_docente cd ON cd.codigo_catedra = c.codigo
JOIN docente d ON d.codigo = cd.codigo_docente
LEFT JOIN prioridad_rol pr ON pr.rol = cd.rol
GROUP BY mv.codigo, c.codigo, c.codigo_materia;--> statement-breakpoint
CREATE UNIQUE INDEX catedra_mostrada_codigo_materia_codigo_catedra_idx
	ON catedra_mostrada (codigo_materia, codigo_catedra);--> statement-breakpoint
ALTER TABLE "docente" DROP CONSTRAINT "docente_rol_fkey";--> statement-breakpoint
ALTER TABLE "docente" DROP COLUMN "rol";
