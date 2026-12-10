import "server-only";
import type { CatedraRegistrada, PlanCatedras } from "@/model/aplicacion/catedras";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/server/db";

const { catedra, catedraDocente } = schema;

type Conexion = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Devuelve las cátedras de la materia, activas o no, con los códigos de sus docentes. */
export async function getCatedrasRegistradas(
  codigoMateria: string,
  conexion: Conexion
): Promise<CatedraRegistrada[]> {
  const filas = await conexion
    .select({
      codigo: catedra.codigo,
      activa: catedra.activa,
      docentes: sql<
        string[]
      >`coalesce(array_agg(${catedraDocente.codigoDocente}) FILTER (WHERE ${catedraDocente.codigoDocente} IS NOT NULL), '{}')`
    })
    .from(catedra)
    .leftJoin(catedraDocente, eq(catedraDocente.codigoCatedra, catedra.codigo))
    .where(eq(catedra.codigoMateria, codigoMateria))
    .groupBy(catedra.codigo, catedra.activa);
  return filas;
}

export async function aplicarCatedras(
  codigoMateria: string,
  { activar, crear, desactivar }: PlanCatedras,
  conexion: Conexion
) {
  if (desactivar.length)
    await conexion
      .update(catedra)
      .set({ activa: false })
      .where(inArray(catedra.codigo, desactivar));
  for (const { codigo, docentes } of activar) {
    await conexion.update(catedra).set({ activa: true }).where(eq(catedra.codigo, codigo));
    for (const { codigo: codigoDocente, rol } of docentes) {
      await conexion
        .update(catedraDocente)
        .set({ rol })
        .where(
          and(
            eq(catedraDocente.codigoCatedra, codigo),
            eq(catedraDocente.codigoDocente, codigoDocente)
          )
        );
    }
  }
  for (const { docentes } of crear) {
    const [nueva] = await conexion
      .insert(catedra)
      .values({ codigoMateria, activa: true })
      .returning({ codigo: catedra.codigo });
    await conexion
      .insert(catedraDocente)
      .values(
        docentes.map((d) => ({ codigoCatedra: nueva!.codigo, codigoDocente: d.codigo, rol: d.rol }))
      );
  }
}
