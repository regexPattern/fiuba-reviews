import "server-only";
import type { DocenteRegistrado } from "@/lib/docentes";
import { and, desc, eq, inArray, ne, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { seleccionarComentarios, type ContextoDocente } from "@/lib/contexto";
import { formatearCuatrimestre } from "@/lib/ofertas";
import { db, schema } from "@/server/db";

const { catedraDocente, comentario, cuatrimestre, docente, equivalencia, materia } = schema;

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

/** Devuelve los docentes con los que cada uno compartió alguna cátedra, activa o no. */
export async function getColegasDocentes(
  codigos: string[],
  conexion: Pick<typeof db, "select"> = db
) {
  const porDocente = new Map<string, Omit<DocenteRegistrado, "codigoMateria">[]>();
  if (!codigos.length) return porDocente;
  const colega = alias(catedraDocente, "colega");
  const filas = await conexion
    .select({
      codigoDocente: catedraDocente.codigoDocente,
      codigo: docente.codigo,
      nombre: docente.nombre,
      nombreSiu: docente.nombreSiu
    })
    .from(catedraDocente)
    .innerJoin(
      colega,
      and(
        eq(colega.codigoCatedra, catedraDocente.codigoCatedra),
        ne(colega.codigoDocente, catedraDocente.codigoDocente)
      )
    )
    .innerJoin(docente, eq(docente.codigo, colega.codigoDocente))
    .where(inArray(catedraDocente.codigoDocente, codigos));
  for (const { codigoDocente, ...colega } of filas) {
    const lista = porDocente.get(codigoDocente) ?? [];
    // Se repite por cada cátedra que compartieron.
    if (!lista.some((c) => c.codigo === colega.codigo)) lista.push(colega);
    porDocente.set(codigoDocente, lista);
  }
  return porDocente;
}

/** Devuelve el contenido de los comentarios de cada docente. */
export async function getComentariosDocentes(
  codigos: string[],
  conexion: Pick<typeof db, "select"> = db
) {
  const porDocente = new Map<string, { contenido: string }[]>();
  if (!codigos.length) return porDocente;
  const filas = await conexion
    .select({ codigoDocente: comentario.codigoDocente, contenido: comentario.contenido })
    .from(comentario)
    .where(inArray(comentario.codigoDocente, codigos));
  for (const { codigoDocente, contenido } of filas) {
    porDocente.set(codigoDocente, [...(porDocente.get(codigoDocente) ?? []), { contenido }]);
  }
  return porDocente;
}

/**
 * Devuelve los comentarios de cada candidato para identificar al docente del SIU.
 */
export async function getContextoDocentes(
  nombreSiu: string,
  codigos: string[]
): Promise<ContextoDocente[]> {
  const [docentes, comentarios] = await Promise.all([
    db
      .select({
        codigo: docente.codigo,
        nombre: docente.nombre,
        nombreSiu: docente.nombreSiu,
        materia: { codigo: materia.codigo, nombre: materia.nombre }
      })
      .from(docente)
      .innerJoin(materia, eq(materia.codigo, docente.codigoMateria))
      .where(inArray(docente.codigo, codigos)),
    db
      .select({
        codigo: comentario.codigo,
        codigoDocente: comentario.codigoDocente,
        contenido: comentario.contenido,
        numero: cuatrimestre.numero,
        anio: cuatrimestre.anio
      })
      .from(comentario)
      .innerJoin(cuatrimestre, eq(cuatrimestre.codigo, comentario.codigoCuatrimestre))
      .where(inArray(comentario.codigoDocente, codigos))
      .orderBy(desc(cuatrimestre.anio), desc(cuatrimestre.numero), desc(comentario.codigo))
  ]);

  return docentes.map((d) => {
    const propios = comentarios
      .filter((c) => c.codigoDocente === d.codigo)
      .map(({ codigo, contenido, numero, anio }) => ({
        codigo,
        contenido,
        cuatrimestre: formatearCuatrimestre({ numero, anio })
      }));
    return {
      ...d,
      cantidadComentarios: propios.length,
      comentarios: seleccionarComentarios(nombreSiu, d.nombre, propios)
    };
  });
}
