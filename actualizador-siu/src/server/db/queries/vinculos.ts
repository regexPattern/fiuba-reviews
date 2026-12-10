import "server-only";
import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { ConflictoReasignacion } from "@/model/revision/reasignacion";
import { db, schema } from "@/server/db";

const { calificacionDolly, comentario, docente } = schema;

type Transaccion = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function verificarPares(codigo: string, desde: string | null, conexion: Transaccion) {
  const pares = await conexion.execute(sql`
    SELECT 1 FROM comentario c JOIN calificacion_dolly d ON d.codigo = c.codigo_calificacion_dolly
    WHERE (c.codigo_docente = ${codigo} OR d.codigo_docente = ${codigo}) AND (
      c.codigo_docente <> d.codigo_docente OR
      (c.fecha_creacion >= ${desde}) IS TRUE <> ((d.fecha_creacion >= ${desde}) IS TRUE)
    ) LIMIT 1
  `);
  if (pares.length)
    throw new ConflictoReasignacion("La operación separaría un comentario de su calificación.");
}

/**
 * Vincula `nombreSiu` al docente `a` dentro de su materia. Si ya estaba vinculado a otro docente
 * (`de`), le pasa a `a` las calificaciones y los comentarios que `de` recibió desde su
 * `fechaVinculo`, porque los alumnos lo encontraron en el sitio con el nombre del SIU equivocado.
 *
 * Se mueven en lugar de copiarse por el `unique` de `comentario.codigo_calificacion_dolly`; el
 * resumen de calificaciones lo mantienen los triggers de `calificacion_dolly`. Lo anterior a
 * `fechaVinculo` y lo que no tiene fecha (anterior a febrero de 2026) queda en `de`.
 */
export async function vincularDocente(
  { nombreSiu, de, a }: { nombreSiu: string; de: string; a: string },
  conexion: Transaccion
) {
  const [anterior] = await conexion
    .select({ fechaVinculo: docente.fechaVinculo })
    .from(docente)
    .where(eq(docente.codigo, de));
  if (!anterior?.fechaVinculo)
    throw new ConflictoReasignacion("El vínculo anterior no tiene fecha de inicio.");
  const desde = anterior.fechaVinculo;
  await verificarPares(de, desde, conexion);
  const calificaciones = await conexion
    .update(calificacionDolly)
    .set({ codigoDocente: a })
    .where(
      and(eq(calificacionDolly.codigoDocente, de), gte(calificacionDolly.fechaCreacion, desde))
    )
    .returning({ codigo: calificacionDolly.codigo });
  const comentarios = await conexion
    .update(comentario)
    .set({ codigoDocente: a })
    .where(and(eq(comentario.codigoDocente, de), gte(comentario.fechaCreacion, desde)))
    .returning({ codigo: comentario.codigo });
  if (comentarios.length) {
    await conexion
      .update(docente)
      .set({ resumenComentarios: null, volumenUltimoResumen: null })
      .where(inArray(docente.codigo, [de, a]));
  }
  // Se desvincula antes de vincular por `docente_codigo_materia_nombre_siu_key`.
  await conexion
    .update(docente)
    .set({ nombreSiu: null, fechaVinculo: null })
    .where(eq(docente.codigo, de));

  await conexion
    .update(docente)
    .set({ nombreSiu, fechaVinculo: sql`now()` })
    .where(eq(docente.codigo, a));
  return { comentariosMovidos: comentarios.length, calificacionesMovidas: calificaciones.length };
}

/**
 * Copia un docente de una equivalencia del plan anterior a `codigoMateria`, con sus calificaciones
 * y comentarios, y devuelve el código de la copia. El original queda intacto en su materia.
 *
 * Las calificaciones se copian con código nuevo para que cada comentario copiado apunte a la suya
 * (`comentario_codigo_calificacion_dolly_key`). Se conservan las fechas de creación, que
 * `vincularDocente` compara con `fechaVinculo`.
 */
export async function copiarDocente(
  { codigo, codigoMateria }: { codigo: string; codigoMateria: string },
  conexion: Transaccion
) {
  await verificarPares(codigo, null, conexion);
  const [copia] = await conexion
    .insert(docente)
    .select(
      conexion
        .select({
          codigo: sql<string>`gen_random_uuid()`.as("codigo"),
          nombre: docente.nombre,
          codigoMateria: sql<string>`${codigoMateria}`.as("codigo_materia"),
          resumenComentarios: docente.resumenComentarios,
          volumenUltimoResumen: docente.volumenUltimoResumen,
          nombreSiu: sql<null>`NULL`.as("nombre_siu"),
          fechaVinculo: sql<null>`NULL`.as("fecha_vinculo")
        })
        .from(docente)
        .where(eq(docente.codigo, codigo))
    )
    .returning({ codigo: docente.codigo });
  if (!copia) throw new Error(`No existe el docente ${codigo}`);

  // Los códigos nuevos se piden antes de insertar para poder asociarles los comentarios.
  await conexion.execute(sql`
    WITH origen AS (
      SELECT c.*, nextval(pg_get_serial_sequence('calificacion_dolly', 'codigo')) AS nuevo
      FROM calificacion_dolly c
      WHERE c.codigo_docente = ${codigo}
    ), copiadas AS (
      INSERT INTO calificacion_dolly (
        codigo, codigo_docente, acepta_critica, asistencia, buen_trato, claridad, clase_organizada,
        cumple_horarios, fomenta_participacion, panorama_amplio, responde_mails, fecha_creacion
      )
      SELECT
        nuevo, ${copia.codigo}, acepta_critica, asistencia, buen_trato, claridad, clase_organizada,
        cumple_horarios, fomenta_participacion, panorama_amplio, responde_mails, fecha_creacion
      FROM origen
    )
    INSERT INTO comentario (
      codigo_docente, codigo_cuatrimestre, contenido, de_dolly, fecha_creacion,
      codigo_calificacion_dolly
    )
    SELECT ${copia.codigo}, c.codigo_cuatrimestre, c.contenido, c.de_dolly, c.fecha_creacion, o.nuevo
    FROM comentario c
    LEFT JOIN origen o ON o.codigo = c.codigo_calificacion_dolly
    WHERE c.codigo_docente = ${codigo}
  `);
  return copia.codigo;
}
