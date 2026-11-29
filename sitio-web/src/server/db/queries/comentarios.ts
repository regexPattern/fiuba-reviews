import "server-only";
import { eq, inArray, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { tags } from "@/server/cache";
import { db, schema } from "@/server/db";

/**
 * Devuelve los comentarios pedidos, en el mismo orden, con su calificación y la materia vigente
 * donde se muestran. Se omiten los que no existen, no tienen calificación o no tienen una
 * cátedra vigente.
 */
export async function getComentariosDestacados(codigos: readonly number[]) {
  "use cache";
  cacheLife("max");

  const { comentario: c, calificacionDolly: ca, cuatrimestre: cu, docente: d } = schema;
  const { catedraDocente: cd, catedraMostrada: cm, materiaVigente: mv } = schema;

  const promedio = sql<number>`(
    ${ca.aceptaCritica} + ${ca.asistencia} + ${ca.buenTrato} + ${ca.claridad} +
    ${ca.claseOrganizada} + ${ca.cumpleHorarios} + ${ca.fomentaParticipacion} +
    ${ca.panoramaAmplio} + ${ca.respondeMails}
  ) / 9.0`.mapWith(Number);

  /*
   * Un docente puede estar en cátedras de varias materias vigentes (por equivalencias). Se
   * prefiere la de su propia materia y, si no, la de la materia más relevante.
   */
  const filas = await db
    .selectDistinctOn([c.codigo], {
      codigo: c.codigo,
      contenido: c.contenido,
      promedio,
      cuatrimestre: { numero: cu.numero, anio: cu.anio },
      docente: d.nombre,
      materia: { codigo: mv.codigo, nombre: mv.nombre },
      codigoCatedra: cm.codigoCatedra
    })
    .from(c)
    .innerJoin(ca, eq(ca.codigo, c.codigoCalificacionDolly))
    .innerJoin(cu, eq(cu.codigo, c.codigoCuatrimestre))
    .innerJoin(d, eq(d.codigo, c.codigoDocente))
    .innerJoin(cd, eq(cd.codigoDocente, d.codigo))
    .innerJoin(cm, eq(cm.codigoCatedra, cd.codigoCatedra))
    .innerJoin(mv, eq(mv.codigo, cm.codigoMateria))
    .where(inArray(c.codigo, [...codigos]))
    .orderBy(c.codigo, sql`${cm.codigoMateria} = ${d.codigoMateria} desc`, mv.orden);

  cacheTag(tags.materias, ...filas.map((fila) => tags.catedra(fila.codigoCatedra)));

  const porCodigo = new Map(filas.map((fila) => [fila.codigo, fila]));

  return codigos.flatMap((codigo) => porCodigo.get(codigo) ?? []);
}

export type ComentarioDestacado = Awaited<ReturnType<typeof getComentariosDestacados>>[number];

/**
 * Devuelve la cantidad de comentarios, calificaciones, docentes calificados y materias vigentes.
 *
 * No se invalida con cada calificación porque el inicio muestra los totales redondeados: alcanza
 * con recalcularlos una vez por día.
 */
export async function getEstadisticas() {
  "use cache";
  cacheLife("days");
  cacheTag(tags.estadisticas, tags.materias);

  const [comentarios, calificaciones, docentes, materias] = await Promise.all([
    db.$count(schema.comentario),
    db.$count(schema.calificacionDolly),
    db.$count(schema.resumenCalificacionesDocente),
    db.$count(schema.materiaVigente)
  ]);

  return { comentarios, calificaciones, docentes, materias };
}
