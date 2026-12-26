import "server-only";
import type { PlanificacionCatedras } from "@/model/aplicacion/catedras";
import type { CatedraConNombres } from "@/model/preparacion/preparacion";
import { and, eq, inArray, sql } from "drizzle-orm";
import { schema, type Transaccion as Conexion } from "@/server/db";

export async function getCatedrasRegistradas(codigos: string[], conexion: Conexion) {
  return conexion
    .select({
      codigoMateria: schema.catedra.codigoMateria,
      codigo: schema.catedra.codigo,
      activa: schema.catedra.activa,
      docentes: sql<
        CatedraConNombres["docentes"]
      >`coalesce(json_agg(json_build_object('codigo', ${schema.docente.codigo}, 'nombre', ${schema.docente.nombre}, 'rol', ${schema.catedraDocente.rol}) ORDER BY ${schema.docente.nombre}) FILTER (WHERE ${schema.docente.codigo} IS NOT NULL), '[]')`
    })
    .from(schema.catedra)
    .leftJoin(schema.catedraDocente, eq(schema.catedraDocente.codigoCatedra, schema.catedra.codigo))
    .leftJoin(schema.docente, eq(schema.docente.codigo, schema.catedraDocente.codigoDocente))
    .where(inArray(schema.catedra.codigoMateria, codigos))
    .groupBy(schema.catedra.codigo, schema.catedra.activa);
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
