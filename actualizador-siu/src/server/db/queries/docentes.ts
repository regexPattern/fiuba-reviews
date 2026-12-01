import "server-only";
import type { DocenteRegistrado } from "@/lib/docentes";
import { eq, inArray, or } from "drizzle-orm";
import { db, schema } from "@/server/db";

const { docente, equivalencia } = schema;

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
