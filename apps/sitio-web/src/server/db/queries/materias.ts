import "server-only";
import { eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { tags } from "@/server/cache";
import { db, schema } from "@/server/db";

const m = schema.materiaVigente;

/**
 * Devuelve las materias de planes vigentes, ordenadas por relevancia. Además del nombre trae lo
 * que necesita el skeleton de la materia para parecerse a la sidebar real.
 */
export async function getMateriasVigentes() {
  "use cache";
  cacheLife("max");
  cacheTag(tags.materias);

  const materias = await db
    .select({
      codigo: m.codigo,
      nombre: m.nombre,
      cantidadCatedras: m.cantidadCatedras,
      cuatrimestreNumero: m.cuatrimestreNumero,
      cuatrimestreAnio: m.cuatrimestreAnio,
      equivalencias: m.equivalencias
    })
    .from(m)
    .orderBy(m.orden);

  return materias.map(
    ({ cuatrimestreNumero: numero, cuatrimestreAnio: anio, equivalencias, ...resto }) => {
      const cuatrimestre = numero !== null && anio !== null ? { numero, anio } : null;
      /* Las equivalencias solo se muestran si la materia no tiene oferta propia. */
      const codigosEquivalencias = cuatrimestre ? [] : equivalencias.map((e) => e.codigo);
      return { ...resto, cuatrimestre, codigosEquivalencias };
    }
  );
}

export type MateriaVigente = Awaited<ReturnType<typeof getMateriasVigentes>>[number];

/** Devuelve la info de una materia vigente, o `null` si no está en un plan vigente. */
export async function getMateria(codigo: string) {
  "use cache";
  cacheLife("max");
  cacheTag(tags.materias, tags.materia(codigo));

  const [materia] = await db
    .select({
      codigo: m.codigo,
      nombre: m.nombre,
      cuatrimestreNumero: m.cuatrimestreNumero,
      cuatrimestreAnio: m.cuatrimestreAnio,
      usaEquivalencias: m.usaEquivalencias,
      codigosMateriasFuente: m.codigosMateriasFuente,
      equivalencias: m.equivalencias
    })
    .from(m)
    .where(eq(m.codigo, codigo))
    .limit(1);

  if (!materia) {
    return null;
  }

  const { cuatrimestreNumero: numero, cuatrimestreAnio: anio, ...resto } = materia;

  return { ...resto, cuatrimestre: numero !== null && anio !== null ? { numero, anio } : null };
}
