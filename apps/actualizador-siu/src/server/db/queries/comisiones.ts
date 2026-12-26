import "server-only";
import type { ComisionConClases } from "@/model/aplicacion/horarios";
import { and, eq, inArray } from "drizzle-orm";
import { schema, type Transaccion } from "@/server/db";

export async function reemplazarComisiones(
  codigosMaterias: string[],
  codigoCuatrimestre: number,
  comisiones: ComisionConClases[],
  conexion: Transaccion
) {
  const catedras = conexion
    .select({ codigo: schema.catedra.codigo })
    .from(schema.catedra)
    .where(inArray(schema.catedra.codigoMateria, codigosMaterias));
  await conexion
    .delete(schema.comision)
    .where(
      and(
        eq(schema.comision.codigoCuatrimestre, codigoCuatrimestre),
        inArray(schema.comision.codigoCatedra, catedras)
      )
    );
  if (!comisiones.length) {
    return;
  }
  const registradas = await conexion
    .insert(schema.comision)
    .values(comisiones.map(({ codigoCatedra }) => ({ codigoCatedra, codigoCuatrimestre })))
    .returning({ codigo: schema.comision.codigo });
  await conexion
    .insert(schema.clase)
    .values(
      comisiones.flatMap(({ clases }, i) =>
        clases.map((clase) => ({ ...clase, codigoComision: registradas[i]!.codigo }))
      )
    );
}
