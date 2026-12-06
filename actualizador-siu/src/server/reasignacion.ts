"use server";

import {
  ConflictoReasignacion,
  planificarReasignacion,
  SchemaReasignacion,
  type Reasignacion
} from "@/lib/reasignacion";
import { enTransaccion, schema } from "@/server/db";
import { getDocentesRegistrados } from "@/server/db/queries/docentes";
import { copiarDocente, vincularDocente } from "@/server/db/queries/vinculos";

export async function confirmarReasignacion(solicitud: Reasignacion) {
  const datos = SchemaReasignacion.safeParse(solicitud);
  if (!datos.success)
    return { ok: false, error: "La reasignación no es válida o no fue confirmada." } as const;
  const { anterior, nombreSiu } = datos.data;
  const { codigoMateria } = anterior;
  try {
    return await enTransaccion(async (tx) => {
      const disponibles = await getDocentesRegistrados([codigoMateria], tx);
      const plan = planificarReasignacion(datos.data, disponibles.get(codigoMateria) ?? []);
      let codigoDestino: string;
      if (plan.tipo === "alta") {
        const [alta] = await tx
          .insert(schema.docente)
          .values({ nombre: plan.nombre, codigoMateria })
          .returning({ codigo: schema.docente.codigo });
        codigoDestino = alta!.codigo;
      } else if (plan.tipo === "copiar") {
        codigoDestino = await copiarDocente({ codigo: plan.codigo, codigoMateria }, tx);
      } else {
        codigoDestino = plan.codigo;
      }
      const movimientos = await vincularDocente(
        { de: anterior.codigo, a: codigoDestino, nombreSiu },
        tx
      );
      return { ok: true, codigoDestino, ...movimientos } as const;
    });
  } catch (error) {
    if (error instanceof ConflictoReasignacion) return { ok: false, error: error.message } as const;
    for (let causa: unknown = error; causa instanceof Error; causa = causa.cause) {
      if ("code" in causa && ["40001", "40P01", "23505"].includes(String(causa.code))) {
        return {
          ok: false,
          error: "Los datos están en conflicto. Volvé a preparar la revisión."
        } as const;
      }
    }
    throw error;
  }
}
