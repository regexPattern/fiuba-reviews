-- Transforma el schema crudo original en el schema optimizado para la app.
-- Reemplaza las migraciones 0000-0005 anteriores (que asumian un estado intermedio).
-- Estado de partida: tablas originales (sin mviews, sin renombres, sin indices extra).

CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Renombres de columnas (nomenclatura mas corta/coherente)
ALTER TABLE comentario RENAME COLUMN es_de_dolly TO de_dolly;
ALTER TABLE materia RENAME COLUMN cuatrimestre_ultima_actualizacion TO codigo_cuatrimestre_ultima_actualizacion;
ALTER TABLE plan RENAME COLUMN esta_vigente TO vigente;
ALTER TABLE plan_materia RENAME COLUMN es_electiva TO electiva;
ALTER TABLE materia RENAME CONSTRAINT materia_cuatrimestre_ultima_actualizacion_fkey TO materia_codigo_cuatrimestre_ultima_actualizacion_fkey;

-- Indices
DROP INDEX comentario_codigo_docente_idx;
CREATE INDEX catedra_codigo_materia_activa_idx ON catedra (codigo_materia, activa);
CREATE INDEX catedra_docente_codigo_docente_idx ON catedra_docente (codigo_docente);
CREATE INDEX comentario_docente_cuatrimestre_idx ON comentario (codigo_docente, codigo_cuatrimestre DESC NULLS LAST, codigo DESC NULLS LAST);
CREATE INDEX docente_codigo_materia_nombre_siu_idx ON docente (codigo_materia, nombre_siu);
CREATE INDEX equivalencia_codigo_materia_plan_anterior_idx ON equivalencia (codigo_materia_plan_anterior);
CREATE INDEX plan_materia_codigo_materia_idx ON plan_materia (codigo_materia);

-- Codigos provisionales COD### -> XX### (conserva los tres digitos).
-- FKs de plan_materia, equivalencia (plan vigente) y catedra tienen ON UPDATE CASCADE.
-- Va antes de crear las mviews para que nazcan con los datos finales.
UPDATE materia
SET codigo = 'XX' || substring(codigo FROM 4)
WHERE codigo ~ '^COD[0-9]{3}$';

-- Resumen de calificaciones por docente (mantenido por triggers)
CREATE TABLE "resumen_calificaciones_docente" (
	"codigo_docente" uuid PRIMARY KEY NOT NULL,
	"cantidad" integer NOT NULL,
	"promedio" double precision NOT NULL,
	"acepta_critica" double precision NOT NULL,
	"asistencia" double precision NOT NULL,
	"buen_trato" double precision NOT NULL,
	"claridad" double precision NOT NULL,
	"clase_organizada" double precision NOT NULL,
	"cumple_horarios" double precision NOT NULL,
	"fomenta_participacion" double precision NOT NULL,
	"panorama_amplio" double precision NOT NULL,
	"responde_mails" double precision NOT NULL
);
ALTER TABLE "resumen_calificaciones_docente" ADD CONSTRAINT "resumen_calificaciones_docente_codigo_docente_fkey" FOREIGN KEY ("codigo_docente") REFERENCES "public"."docente"("codigo") ON DELETE cascade ON UPDATE no action;CREATE FUNCTION refresh_resumen_calificaciones_docente(codigos_docente uuid[]) RETURNS void
LANGUAGE sql AS $$
	DELETE FROM resumen_calificaciones_docente r
	WHERE r.codigo_docente = ANY (codigos_docente)
		AND NOT EXISTS (
			SELECT 1 FROM calificacion_dolly c WHERE c.codigo_docente = r.codigo_docente
		);

	INSERT INTO resumen_calificaciones_docente (
		codigo_docente, cantidad, promedio, acepta_critica, asistencia, buen_trato, claridad,
		clase_organizada, cumple_horarios, fomenta_participacion, panorama_amplio, responde_mails
	)
	SELECT
		c.codigo_docente,
		count(*)::int,
		(avg(c.acepta_critica) + avg(c.asistencia) + avg(c.buen_trato) + avg(c.claridad)
			+ avg(c.clase_organizada) + avg(c.cumple_horarios) + avg(c.fomenta_participacion)
			+ avg(c.panorama_amplio) + avg(c.responde_mails))::double precision / 9.0,
		avg(c.acepta_critica)::double precision,
		avg(c.asistencia)::double precision,
		avg(c.buen_trato)::double precision,
		avg(c.claridad)::double precision,
		avg(c.clase_organizada)::double precision,
		avg(c.cumple_horarios)::double precision,
		avg(c.fomenta_participacion)::double precision,
		avg(c.panorama_amplio)::double precision,
		avg(c.responde_mails)::double precision
	FROM calificacion_dolly c
	WHERE c.codigo_docente = ANY (codigos_docente)
	GROUP BY c.codigo_docente
	ON CONFLICT (codigo_docente) DO UPDATE SET
		cantidad = EXCLUDED.cantidad,
		promedio = EXCLUDED.promedio,
		acepta_critica = EXCLUDED.acepta_critica,
		asistencia = EXCLUDED.asistencia,
		buen_trato = EXCLUDED.buen_trato,
		claridad = EXCLUDED.claridad,
		clase_organizada = EXCLUDED.clase_organizada,
		cumple_horarios = EXCLUDED.cumple_horarios,
		fomenta_participacion = EXCLUDED.fomenta_participacion,
		panorama_amplio = EXCLUDED.panorama_amplio,
		responde_mails = EXCLUDED.responde_mails;
$$;
CREATE FUNCTION trg_resumen_calificaciones_insert() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	PERFORM refresh_resumen_calificaciones_docente(
		ARRAY(SELECT DISTINCT codigo_docente FROM new_rows)
	);
	RETURN NULL;
END $$;
CREATE FUNCTION trg_resumen_calificaciones_update() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	PERFORM refresh_resumen_calificaciones_docente(
		ARRAY(
			SELECT codigo_docente FROM new_rows
			UNION
			SELECT codigo_docente FROM old_rows
		)
	);
	RETURN NULL;
END $$;
CREATE FUNCTION trg_resumen_calificaciones_delete() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	PERFORM refresh_resumen_calificaciones_docente(
		ARRAY(SELECT DISTINCT codigo_docente FROM old_rows)
	);
	RETURN NULL;
END $$;
CREATE FUNCTION trg_resumen_calificaciones_truncate() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	TRUNCATE resumen_calificaciones_docente;
	RETURN NULL;
END $$;
CREATE TRIGGER resumen_calificaciones_insert
	AFTER INSERT ON calificacion_dolly
	REFERENCING NEW TABLE AS new_rows
	FOR EACH STATEMENT EXECUTE FUNCTION trg_resumen_calificaciones_insert();
CREATE TRIGGER resumen_calificaciones_update
	AFTER UPDATE ON calificacion_dolly
	REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows
	FOR EACH STATEMENT EXECUTE FUNCTION trg_resumen_calificaciones_update();
CREATE TRIGGER resumen_calificaciones_delete
	AFTER DELETE ON calificacion_dolly
	REFERENCING OLD TABLE AS old_rows
	FOR EACH STATEMENT EXECUTE FUNCTION trg_resumen_calificaciones_delete();
CREATE TRIGGER resumen_calificaciones_truncate
	AFTER TRUNCATE ON calificacion_dolly
	FOR EACH STATEMENT EXECUTE FUNCTION trg_resumen_calificaciones_truncate();
SELECT refresh_resumen_calificaciones_docente(ARRAY(SELECT DISTINCT codigo_docente FROM calificacion_dolly));

CREATE MATERIALIZED VIEW materia_vigente AS
WITH vigentes AS (
	SELECT pm.codigo_materia AS codigo, count(DISTINCT pm.codigo_plan)::int AS cantidad_planes
	FROM plan_materia pm
	JOIN plan p ON p.codigo = pm.codigo_plan
	WHERE p.vigente
	GROUP BY pm.codigo_materia
),
base AS (
	SELECT
		m.codigo,
		m.nombre,
		v.cantidad_planes,
		cu.numero AS cuatrimestre_numero,
		cu.anio AS cuatrimestre_anio,
		m.codigo_cuatrimestre_ultima_actualizacion IS NULL AS usa_equivalencias,
		COALESCE((
			SELECT jsonb_agg(
				jsonb_build_object('codigo', a.codigo, 'nombre', a.nombre) ORDER BY a.codigo
			)
			FROM equivalencia e
			JOIN materia a ON a.codigo = e.codigo_materia_plan_anterior
			WHERE e.codigo_materia_plan_vigente = m.codigo
		), '[]'::jsonb) AS equivalencias
	FROM vigentes v
	JOIN materia m ON m.codigo = v.codigo
	LEFT JOIN cuatrimestre cu ON cu.codigo = m.codigo_cuatrimestre_ultima_actualizacion
),
con_fuentes AS (
	SELECT
		b.*,
		CASE
			WHEN b.usa_equivalencias THEN ARRAY(
				SELECT e.codigo_materia_plan_anterior
				FROM equivalencia e
				WHERE e.codigo_materia_plan_vigente = b.codigo
				ORDER BY e.codigo_materia_plan_anterior
			)
			ELSE ARRAY[b.codigo]
		END AS codigos_materias_fuente
	FROM base b
),
con_catedras AS (
	SELECT
		f.*,
		(
			SELECT count(*)
			FROM catedra c
			WHERE c.codigo_materia = ANY (f.codigos_materias_fuente)
				AND (f.usa_equivalencias OR c.activa)
		)::int AS cantidad_catedras
	FROM con_fuentes f
)
SELECT
	codigo,
	nombre,
	cantidad_planes,
	cantidad_catedras,
	cuatrimestre_numero,
	cuatrimestre_anio,
	usa_equivalencias,
	codigos_materias_fuente,
	equivalencias,
	(row_number() OVER (ORDER BY cantidad_planes DESC, cantidad_catedras DESC, nombre))::int AS orden
FROM con_catedras;
CREATE UNIQUE INDEX materia_vigente_codigo_idx ON materia_vigente (codigo);
CREATE INDEX materia_vigente_orden_idx ON materia_vigente (orden);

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
LEFT JOIN prioridad_rol pr ON pr.rol = d.rol
GROUP BY mv.codigo, c.codigo, c.codigo_materia;
CREATE UNIQUE INDEX catedra_mostrada_codigo_materia_codigo_catedra_idx
	ON catedra_mostrada (codigo_materia, codigo_catedra);

CREATE VIEW calificacion_catedra AS
SELECT cd.codigo_catedra, avg(r.promedio)::double precision AS calificacion
FROM catedra_docente cd
JOIN resumen_calificaciones_docente r ON r.codigo_docente = cd.codigo_docente
GROUP BY cd.codigo_catedra;

CREATE FUNCTION refresh_materialized_views() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
	REFRESH MATERIALIZED VIEW CONCURRENTLY materia_vigente;
	REFRESH MATERIALIZED VIEW CONCURRENTLY catedra_mostrada;
END $$;

