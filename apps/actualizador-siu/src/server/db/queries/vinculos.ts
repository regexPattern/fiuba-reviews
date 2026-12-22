import "server-only";
import type { NombreGenerado } from "@/model/nombres";
import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { ConflictoReasignacion } from "@/model/aplicacion/aplicacion";
import { schema, type Transaccion } from "@/server/db";

const SIN_VINCULO = { nombreSiu: null, fechaVinculo: null, nombres: null, apellidos: null };

async function verificarPares(codigo: string, desde: string | null, conexion: Transaccion) {
  const pares = await conexion.execute(sql`
    SELECT 1 FROM comentario c JOIN calificacion_dolly d ON d.codigo = c.codigo_calificacion_dolly
    WHERE (c.codigo_docente = ${codigo} OR d.codigo_docente = ${codigo}) AND (
      c.codigo_docente <> d.codigo_docente OR
      (c.fecha_creacion >= ${desde}) IS TRUE <> ((d.fecha_creacion >= ${desde}) IS TRUE)
    ) LIMIT 1
  `);
  if (pares.length) {
    throw new ConflictoReasignacion("La operación separaría un comentario de su calificación.");
  }
}

export async function transferirVinculo(
  { nombreSiu, de, a }: { nombreSiu: string; de: string; a: string },
  conexion: Transaccion
) {
  const [anterior] = await conexion
    .select({ fechaVinculo: schema.docente.fechaVinculo })
    .from(schema.docente)
    .where(eq(schema.docente.codigo, de));
  if (!anterior?.fechaVinculo) {
    throw new ConflictoReasignacion("El vínculo anterior no tiene fecha de inicio.");
  }
  const desde = anterior.fechaVinculo;
  await verificarPares(de, desde, conexion);
  const calificaciones = await conexion
    .update(schema.calificacionDolly)
    .set({ codigoDocente: a })
    .where(
      and(
        eq(schema.calificacionDolly.codigoDocente, de),
        gte(schema.calificacionDolly.fechaCreacion, desde)
      )
    )
    .returning({ codigo: schema.calificacionDolly.codigo });
  const comentarios = await conexion
    .update(schema.comentario)
    .set({ codigoDocente: a })
    .where(
      and(eq(schema.comentario.codigoDocente, de), gte(schema.comentario.fechaCreacion, desde))
    )
    .returning({ codigo: schema.comentario.codigo });
  if (comentarios.length) {
    await conexion
      .update(schema.docente)
      .set({ resumenComentarios: null, volumenUltimoResumen: null })
      .where(inArray(schema.docente.codigo, [de, a]));
  }
  await conexion.update(schema.docente).set(SIN_VINCULO).where(eq(schema.docente.codigo, de));

  await conexion
    .update(schema.docente)
    .set({ nombreSiu, fechaVinculo: sql`now()` })
    .where(eq(schema.docente.codigo, a));
  return { comentariosMovidos: comentarios.length, calificacionesMovidas: calificaciones.length };
}

export async function copiarDocente(
  { codigo, codigoMateria }: { codigo: string; codigoMateria: string },
  conexion: Transaccion
) {
  await verificarPares(codigo, null, conexion);
  const [copia] = await conexion
    .insert(schema.docente)
    .select(
      conexion
        .select({
          codigo: sql<string>`gen_random_uuid()`.as("codigo"),
          nombre: schema.docente.nombre,
          codigoMateria: sql<string>`${codigoMateria}`.as("codigo_materia"),
          resumenComentarios: schema.docente.resumenComentarios,
          volumenUltimoResumen: schema.docente.volumenUltimoResumen,
          nombreSiu: sql<null>`NULL`.as("nombre_siu"),
          fechaVinculo: sql<null>`NULL`.as("fecha_vinculo")
        })
        .from(schema.docente)
        .where(eq(schema.docente.codigo, codigo))
    )
    .returning({ codigo: schema.docente.codigo });
  if (!copia) {
    throw new Error(`No existe el docente ${codigo}`);
  }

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

function columnasNombreCompleto({ nombres, apellidos }: NombreGenerado) {
  return { nombres: nombres.trim() || null, apellidos: apellidos.trim() };
}

export async function guardarNombreCompleto(
  codigo: string,
  nombre: NombreGenerado,
  conexion: Transaccion
) {
  await conexion
    .update(schema.docente)
    .set(columnasNombreCompleto(nombre))
    .where(eq(schema.docente.codigo, codigo));
}

export async function darDeAltaDocente(
  nombre: NombreGenerado,
  codigoMateria: string,
  conexion: Transaccion
) {
  const columnas = columnasNombreCompleto(nombre);
  const [alta] = await conexion
    .insert(schema.docente)
    .values({ ...columnas, nombre: columnas.apellidos, codigoMateria })
    .returning({ codigo: schema.docente.codigo });
  return alta!.codigo;
}

export async function vincularDocente(codigo: string, nombreSiu: string, conexion: Transaccion) {
  await conexion
    .update(schema.docente)
    .set({ nombreSiu, fechaVinculo: sql`now()` })
    .where(eq(schema.docente.codigo, codigo));
}

export async function revincularDocente(codigo: string, nombreSiu: string, conexion: Transaccion) {
  await conexion.update(schema.docente).set({ nombreSiu }).where(eq(schema.docente.codigo, codigo));
}

export async function desvincularDocente(codigo: string, conexion: Transaccion) {
  await conexion.update(schema.docente).set(SIN_VINCULO).where(eq(schema.docente.codigo, codigo));
}
