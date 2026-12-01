import "server-only";
import type { DocenteRegistrado } from "@/lib/docentes";
import { and, desc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
  buscarMenciones,
  MAX_COMENTARIOS_RECIENTES,
  MAX_MENCIONES,
  type ContextoDocente
} from "@/lib/contexto";
import { formatearCuatrimestre } from "@/lib/ofertas";
import { db, schema } from "@/server/db";

const {
  catedraDocente,
  comentario,
  cuatrimestre,
  docente,
  equivalencia,
  materia,
  resumenCalificacionesDocente
} = schema;

/**
 * Devuelve, por cada materia, sus docentes y los de las materias del plan anterior que tiene como
 * equivalencias.
 */
export async function getDocentesRegistrados(
  codigos: string[],
  conexion: Pick<typeof db, "select"> = db
) {
  const porMateria = new Map<string, DocenteRegistrado[]>(codigos.map((c) => [c, []]));
  if (!codigos.length) return porMateria;
  const filas = await conexion
    .select({
      materia: equivalencia.codigoMateriaPlanVigente,
      codigo: docente.codigo,
      nombre: docente.nombre,
      nombreSiu: docente.nombreSiu,
      codigoMateria: docente.codigoMateria
    })
    .from(docente)
    .leftJoin(equivalencia, eq(equivalencia.codigoMateriaPlanAnterior, docente.codigoMateria))
    .where(
      or(
        inArray(docente.codigoMateria, codigos),
        inArray(equivalencia.codigoMateriaPlanVigente, codigos)
      )
    );
  const vistos = new Set<string>();
  for (const { materia, ...registrado } of filas) {
    // El left join repite los docentes propios por cada materia que tiene a la suya como anterior.
    for (const destino of [registrado.codigoMateria, materia]) {
      const lista = destino ? porMateria.get(destino) : undefined;
      if (!lista || vistos.has(`${destino}\n${registrado.codigo}`)) continue;
      vistos.add(`${destino}\n${registrado.codigo}`);
      lista.push(registrado);
    }
  }
  return porMateria;
}

/**
 * Devuelve lo que ayuda a decidir si un docente de la base es el del SIU: el resumen y algunos
 * comentarios, los que mencionan otras palabras del nombre del SIU y sus compañeros de cátedra.
 */
export async function getContextoDocentes(
  nombreSiu: string,
  codigos: string[]
): Promise<ContextoDocente[]> {
  const otro = alias(catedraDocente, "otro");
  const companero = alias(docente, "companero");
  const [docentes, comentarios, companeros] = await Promise.all([
    db
      .select({
        codigo: docente.codigo,
        nombre: docente.nombre,
        nombreSiu: docente.nombreSiu,
        resumen: docente.resumenComentarios,
        materia: { codigo: materia.codigo, nombre: materia.nombre },
        cantidadCalificaciones: sql<number>`coalesce(${resumenCalificacionesDocente.cantidad}, 0)`,
        promedio: resumenCalificacionesDocente.promedio
      })
      .from(docente)
      .innerJoin(materia, eq(materia.codigo, docente.codigoMateria))
      .leftJoin(
        resumenCalificacionesDocente,
        eq(resumenCalificacionesDocente.codigoDocente, docente.codigo)
      )
      .where(inArray(docente.codigo, codigos)),
    db
      .select({
        codigoDocente: comentario.codigoDocente,
        contenido: comentario.contenido,
        numero: cuatrimestre.numero,
        anio: cuatrimestre.anio
      })
      .from(comentario)
      .innerJoin(cuatrimestre, eq(cuatrimestre.codigo, comentario.codigoCuatrimestre))
      .where(inArray(comentario.codigoDocente, codigos))
      .orderBy(desc(cuatrimestre.anio), desc(cuatrimestre.numero), desc(comentario.codigo)),
    db
      .selectDistinct({ codigoDocente: catedraDocente.codigoDocente, nombre: companero.nombre })
      .from(catedraDocente)
      .innerJoin(
        otro,
        and(
          eq(otro.codigoCatedra, catedraDocente.codigoCatedra),
          ne(otro.codigoDocente, catedraDocente.codigoDocente)
        )
      )
      .innerJoin(companero, eq(companero.codigo, otro.codigoDocente))
      .where(inArray(catedraDocente.codigoDocente, codigos))
      .orderBy(companero.nombre)
  ]);

  return docentes.map((d) => {
    const propios = comentarios
      .filter((c) => c.codigoDocente === d.codigo)
      .map(({ contenido, numero, anio }) => ({
        contenido,
        cuatrimestre: formatearCuatrimestre({ numero, anio })
      }));
    return {
      ...d,
      cantidadComentarios: propios.length,
      companeros: companeros.filter((c) => c.codigoDocente === d.codigo).map((c) => c.nombre),
      recientes: propios.slice(0, MAX_COMENTARIOS_RECIENTES),
      menciones: buscarMenciones(nombreSiu, d.nombre, propios).slice(0, MAX_MENCIONES)
    };
  });
}
