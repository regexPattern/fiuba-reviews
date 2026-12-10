import "server-only";
import type { CambioCodigo, MateriaConCodigo, MateriaRegistrada } from "@/model/codigos";
import { and, eq, exists, inArray, notExists, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/server/db";

const { materia, planMateria, plan, carrera, cuatrimestre } = schema;

/** Devuelve todas las materias de la base e indica cuáles están en algún plan vigente. */
export async function getMateriasRegistradas(
  conexion: Pick<typeof db, "select"> = db
): Promise<MateriaRegistrada[]> {
  return conexion
    .select({
      codigo: materia.codigo,
      nombre: materia.nombre,
      esVigente: exists(
        db
          .select({ uno: sql`1` })
          .from(planMateria)
          .innerJoin(plan, eq(plan.codigo, planMateria.codigoPlan))
          .where(and(eq(planMateria.codigoMateria, materia.codigo), eq(plan.vigente, true)))
      ).mapWith(Boolean)
    })
    .from(materia)
    .orderBy(materia.codigo);
}

/**
 * Cambia el código de una materia. Las tablas que la referencian lo toman por `ON UPDATE CASCADE`.
 * Devuelve `false` si la materia ya no tiene el código viejo o si el nuevo ya está ocupado.
 */
export async function cambiarCodigoMateria(
  { de, a }: CambioCodigo,
  conexion: Pick<typeof db, "update"> = db
) {
  const ocupada = alias(materia, "ocupada");
  const cambiadas = await conexion
    .update(materia)
    .set({ codigo: a })
    .where(
      and(
        eq(materia.codigo, de),
        notExists(
          db
            .select({ uno: sql`1` })
            .from(ocupada)
            .where(eq(ocupada.codigo, a))
        )
      )
    )
    .returning({ codigo: materia.codigo });
  return cambiadas.length > 0;
}

/**
 * Crea la materia y la agrega al plan vigente de cada una de sus carreras. La oferta no dice si es
 * electiva, así que ese dato queda en `null`.
 */
export async function darDeAltaMateria(
  { codigo, nombre }: MateriaConCodigo,
  carreras: string[],
  conexion: Pick<typeof db, "insert" | "select"> = db
) {
  await conexion.insert(materia).values({ codigo, nombre });
  if (!carreras.length) return;
  const planes = await conexion
    .select({ codigo: plan.codigo })
    .from(plan)
    .innerJoin(carrera, eq(carrera.codigo, plan.codigoCarrera))
    .where(and(eq(plan.vigente, true), inArray(carrera.nombre, carreras)));
  if (!planes.length) return;
  await conexion
    .insert(planMateria)
    .values(planes.map((p) => ({ codigoPlan: p.codigo, codigoMateria: codigo, electiva: null })));
}

export async function refrescarVistas(conexion: Pick<typeof db, "execute"> = db) {
  await conexion.execute(sql`SELECT refresh_materialized_views()`);
}

/** Anota en la materia el cuatrimestre de la oferta con la que se actualizó. */
export async function marcarActualizacion(
  codigoMateria: string,
  { numero, anio }: { numero: 1 | 2; anio: number },
  conexion: Pick<typeof db, "insert" | "select" | "update">
) {
  await conexion.insert(cuatrimestre).values({ numero, anio }).onConflictDoNothing();
  const [{ codigo }] = (await conexion
    .select({ codigo: cuatrimestre.codigo })
    .from(cuatrimestre)
    .where(and(eq(cuatrimestre.numero, numero), eq(cuatrimestre.anio, anio)))) as [
    { codigo: number }
  ];
  await conexion
    .update(materia)
    .set({ codigoCuatrimestreUltimaActualizacion: codigo })
    .where(eq(materia.codigo, codigoMateria));
}
