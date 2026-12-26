import "server-only";
import type { CambioCodigo, MateriaConCodigo, MateriaRegistrada } from "@/model/codigos";
import { and, eq, exists, inArray, notExists, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/server/db";

export async function getMateriasRegistradas(
  conexion: Pick<typeof db, "select"> = db
): Promise<MateriaRegistrada[]> {
  return conexion
    .select({
      codigo: schema.materia.codigo,
      nombre: schema.materia.nombre,
      esVigente: exists(
        conexion
          .select({ uno: sql`1` })
          .from(schema.planMateria)
          .innerJoin(schema.plan, eq(schema.plan.codigo, schema.planMateria.codigoPlan))
          .where(
            and(
              eq(schema.planMateria.codigoMateria, schema.materia.codigo),
              eq(schema.plan.vigente, true)
            )
          )
      ).mapWith(Boolean)
    })
    .from(schema.materia)
    .orderBy(schema.materia.codigo);
}

export async function getUltimasActualizaciones(
  codigos: string[],
  conexion: Pick<typeof db, "select"> = db
) {
  const filas = await conexion
    .select({
      codigo: schema.materia.codigo,
      numero: schema.cuatrimestre.numero,
      anio: schema.cuatrimestre.anio
    })
    .from(schema.materia)
    .innerJoin(
      schema.cuatrimestre,
      eq(schema.cuatrimestre.codigo, schema.materia.codigoCuatrimestreUltimaActualizacion)
    )
    .where(inArray(schema.materia.codigo, codigos));
  return new Map(filas.map(({ codigo, ...cuatrimestre }) => [codigo, cuatrimestre]));
}

export async function cambiarCodigoMateria(
  { de, a }: CambioCodigo,
  conexion: Pick<typeof db, "select" | "update"> = db
) {
  const ocupada = alias(schema.materia, "ocupada");
  const cambiadas = await conexion
    .update(schema.materia)
    .set({ codigo: a })
    .where(
      and(
        eq(schema.materia.codigo, de),
        notExists(
          conexion
            .select({ uno: sql`1` })
            .from(ocupada)
            .where(eq(ocupada.codigo, a))
        )
      )
    )
    .returning({ codigo: schema.materia.codigo });
  return cambiadas.length > 0;
}

export async function darDeAltaMateria(
  { codigo, nombre }: MateriaConCodigo,
  carreras: string[],
  conexion: Pick<typeof db, "insert" | "select"> = db
) {
  await conexion.insert(schema.materia).values({ codigo, nombre });
  if (!carreras.length) {
    return;
  }
  const planes = await conexion
    .select({ codigo: schema.plan.codigo })
    .from(schema.plan)
    .innerJoin(schema.carrera, eq(schema.carrera.codigo, schema.plan.codigoCarrera))
    .where(and(eq(schema.plan.vigente, true), inArray(schema.carrera.nombre, carreras)));
  if (!planes.length) {
    return;
  }
  await conexion
    .insert(schema.planMateria)
    .values(planes.map((p) => ({ codigoPlan: p.codigo, codigoMateria: codigo, electiva: null })));
}

export async function refrescarVistas(conexion: Pick<typeof db, "execute"> = db) {
  await conexion.execute(sql`SELECT refresh_materialized_views()`);
}

export async function marcarActualizacion(
  codigoMateria: string,
  { numero, anio }: { numero: 1 | 2; anio: number },
  conexion: Pick<typeof db, "insert" | "select" | "update">
) {
  await conexion.insert(schema.cuatrimestre).values({ numero, anio }).onConflictDoNothing();
  const [{ codigo }] = (await conexion
    .select({ codigo: schema.cuatrimestre.codigo })
    .from(schema.cuatrimestre)
    .where(and(eq(schema.cuatrimestre.numero, numero), eq(schema.cuatrimestre.anio, anio)))) as [
    { codigo: number }
  ];
  await conexion
    .update(schema.materia)
    .set({ codigoCuatrimestreUltimaActualizacion: codigo })
    .where(eq(schema.materia.codigo, codigoMateria));
}
