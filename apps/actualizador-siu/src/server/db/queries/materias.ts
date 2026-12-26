import "server-only";
import type { CambioCodigo, MateriaConCodigo, MateriaRegistrada } from "@/model/codigos";
import type { Cuatrimestre } from "@/model/ofertas";
import { and, eq, exists, inArray, notExists, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema, type Transaccion } from "@/server/db";
import { registrarCuatrimestre } from "@/server/db/queries/cuatrimestres";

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
): Promise<Map<string, Cuatrimestre>> {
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
  return new Map(
    filas.map(({ codigo, numero, anio }) => [
      codigo,
      { numero: numero as Cuatrimestre["numero"], anio }
    ])
  );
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
  codigosCarreras: number[],
  conexion: Pick<typeof db, "insert" | "select"> = db
) {
  await conexion.insert(schema.materia).values({ codigo, nombre });
  const planes = await conexion
    .select({ codigo: schema.plan.codigo })
    .from(schema.plan)
    .where(and(eq(schema.plan.vigente, true), inArray(schema.plan.codigoCarrera, codigosCarreras)));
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
  cuatrimestre: Cuatrimestre,
  conexion: Transaccion
) {
  await conexion
    .update(schema.materia)
    .set({
      codigoCuatrimestreUltimaActualizacion: await registrarCuatrimestre(cuatrimestre, conexion)
    })
    .where(eq(schema.materia.codigo, codigoMateria));
}
