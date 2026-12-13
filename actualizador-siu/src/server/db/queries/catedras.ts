import "server-only";
import type { CatedraRegistrada, PlanificacionCatedras } from "@/model/aplicacion/catedras";
import { and, eq, inArray, sql } from "drizzle-orm";
import { schema, type Transaccion as Conexion } from "@/server/db";

export async function getCatedrasRegistradas(
  codigoMateria: string,
  conexion: Conexion
): Promise<CatedraRegistrada[]> {
  const filas = await conexion
    .select({
      codigo: schema.catedra.codigo,
      activa: schema.catedra.activa,
      docentes: sql<
        string[]
      >`coalesce(array_agg(${schema.catedraDocente.codigoDocente}) FILTER (WHERE ${schema.catedraDocente.codigoDocente} IS NOT NULL), '{}')`
    })
    .from(schema.catedra)
    .leftJoin(schema.catedraDocente, eq(schema.catedraDocente.codigoCatedra, schema.catedra.codigo))
    .where(eq(schema.catedra.codigoMateria, codigoMateria))
    .groupBy(schema.catedra.codigo, schema.catedra.activa);
  return filas;
}

export async function aplicarCatedras(
  codigoMateria: string,
  { activar, crear, desactivar }: PlanificacionCatedras,
  conexion: Conexion
) {
  if (desactivar.length) {
    await conexion
      .update(schema.catedra)
      .set({ activa: false })
      .where(inArray(schema.catedra.codigo, desactivar));
  }
  for (const { codigo, docentes } of activar) {
    await conexion
      .update(schema.catedra)
      .set({ activa: true })
      .where(eq(schema.catedra.codigo, codigo));
    for (const { codigo: codigoDocente, rol } of docentes) {
      await conexion
        .update(schema.catedraDocente)
        .set({ rol })
        .where(
          and(
            eq(schema.catedraDocente.codigoCatedra, codigo),
            eq(schema.catedraDocente.codigoDocente, codigoDocente)
          )
        );
    }
  }
  for (const { docentes } of crear) {
    const [nueva] = await conexion
      .insert(schema.catedra)
      .values({ codigoMateria, activa: true })
      .returning({ codigo: schema.catedra.codigo });
    await conexion.insert(schema.catedraDocente).values(
      docentes.map((d) => ({
        codigoCatedra: nueva!.codigo,
        codigoDocente: d.codigo,
        rol: d.rol
      }))
    );
  }
}
