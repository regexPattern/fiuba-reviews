import "server-only";
import { and, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { tags } from "@/server/cache";
import { db, schema } from "@/server/db";

const m = schema.materiaVigente;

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
      const codigosEquivalencias = cuatrimestre ? [] : equivalencias.map((e) => e.codigo);
      return { ...resto, cuatrimestre, codigosEquivalencias };
    }
  );
}

export type MateriaVigente = Awaited<ReturnType<typeof getMateriasVigentes>>[number];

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

/** No se cachea porque la sincronización de códigos puede cambiarlos sin invalidar el caché. */
export async function getMateriasPlanVigente(codigoCarrera: number) {
  return db
    .select({ codigo: schema.materia.codigo, nombre: schema.materia.nombre })
    .from(schema.plan)
    .innerJoin(schema.planMateria, eq(schema.planMateria.codigoPlan, schema.plan.codigo))
    .innerJoin(schema.materia, eq(schema.materia.codigo, schema.planMateria.codigoMateria))
    .where(and(eq(schema.plan.codigoCarrera, codigoCarrera), eq(schema.plan.vigente, true)));
}
