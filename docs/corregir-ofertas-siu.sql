-- FIUBA Reviews · Corrección puntual de tres envíos del SIU en PostgreSQL.
-- Ejecutá todo el archivo en una sola sesión, primero con ROLLBACK.
-- Si las tres filas dicen «Lista», respaldá los originales en privado.
-- Para confirmar en ese entorno, repetí el archivo cambiando solo la última
-- sentencia por COMMIT. En otro entorno, empezá de nuevo con ROLLBACK.
-- Si un control falla, no se modifica ninguna de las tres filas.

BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '15s';

-- Evita que el actualizador registre una oferta procesada entre el control
-- y la corrección. Las lecturas siguen habilitadas.
LOCK TABLE public.oferta_comisiones, public.oferta_comisiones_raw
    IN SHARE ROW EXCLUSIVE MODE;

WITH objetivos(carrera, anio, numero, accion, huella) AS (
    VALUES
        ('Ingeniería en Petróleo', 2025, 2, 'Mover a 1C2026',
         'd518779236853e9e37531e51955cb02fc3712163c44ef2269328d31cc6806587'),
        ('Ingeniería en Agrimensura', 2026, 1, 'Eliminar',
         'b551d1519369252314aa398e2752a87083a0875fca90d5e532fd6b61cbd95ffe'),
        ('Ingeniería en Energía Eléctrica', 2026, 1, 'Eliminar',
         'fb4a89684bd2ce07740ec3ed3a2d5003c20922892a62a46a1f93b80881cc46b4')
),
revision AS (
    SELECT o.*, c.codigo AS id_carrera, q.codigo AS origen, d.codigo AS destino,
           CASE
               WHEN c.codigo IS NULL THEN 'Falta la carrera'
               WHEN q.codigo IS NULL THEN 'Falta el cuatrimestre de origen'
               WHEN o.accion = 'Mover a 1C2026' AND d.codigo IS NULL
                   THEN 'Falta el cuatrimestre de destino'
               WHEN r.codigo_carrera IS NULL THEN 'No está la fila original'
               WHEN encode(sha256(convert_to(r.contenido, 'UTF8')), 'hex') <> o.huella
                   THEN 'El contenido difiere del revisado'
               WHEN EXISTS (
                   SELECT 1 FROM public.oferta_comisiones p
                   WHERE p.codigo_carrera = c.codigo
                     AND p.codigo_cuatrimestre IN (q.codigo, d.codigo)
               ) THEN 'Ya hay una oferta procesada'
               WHEN EXISTS (
                   SELECT 1 FROM public.oferta_comisiones_raw otra
                   WHERE otra.codigo_carrera = c.codigo
                     AND otra.codigo_cuatrimestre = d.codigo
               ) THEN 'El destino está ocupado'
               ELSE 'Lista'
           END AS control
    FROM objetivos o
    LEFT JOIN public.carrera c ON c.nombre = o.carrera
    LEFT JOIN public.cuatrimestre q ON (q.anio, q.numero) = (o.anio, o.numero)
    LEFT JOIN public.cuatrimestre d
        ON o.accion = 'Mover a 1C2026' AND (d.anio, d.numero) = (2026, 1)
    LEFT JOIN public.oferta_comisiones_raw r
        ON (r.codigo_carrera, r.codigo_cuatrimestre) = (c.codigo, q.codigo)
),
listas AS (
    SELECT * FROM revision
    WHERE (SELECT count(*) FROM revision WHERE control = 'Lista') = 3
),
movidas AS (
    UPDATE public.oferta_comisiones_raw r
    SET codigo_cuatrimestre = l.destino
    FROM listas l
    WHERE l.accion = 'Mover a 1C2026'
      AND (r.codigo_carrera, r.codigo_cuatrimestre) = (l.id_carrera, l.origen)
    RETURNING r.codigo_carrera
),
eliminadas AS (
    DELETE FROM public.oferta_comisiones_raw r
    USING listas l
    WHERE l.accion = 'Eliminar'
      AND (r.codigo_carrera, r.codigo_cuatrimestre) = (l.id_carrera, l.origen)
    RETURNING r.codigo_carrera
)
SELECT current_database() AS base, v.carrera,
       concat(v.numero, 'C', v.anio) AS cuatrimestre_original,
       v.control, v.accion,
       (m.codigo_carrera IS NOT NULL OR e.codigo_carrera IS NOT NULL) AS afectada_en_transaccion
FROM revision v
LEFT JOIN movidas m ON m.codigo_carrera = v.id_carrera
LEFT JOIN eliminadas e ON e.codigo_carrera = v.id_carrera
ORDER BY v.carrera;

ROLLBACK;
