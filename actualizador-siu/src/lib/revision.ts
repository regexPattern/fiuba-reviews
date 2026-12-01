import type { CambioCodigo, MateriaConCodigo, PlanCodigos } from "./codigos";
import { z } from "zod";

const SchemaDecision = z.discriminatedUnion("accion", [
  z.object({ codigo: z.string(), accion: z.literal("alta") }),
  z.object({ codigo: z.string(), accion: z.literal("omitir") }),
  z.object({ codigo: z.string(), accion: z.literal("vincular"), de: z.string() })
]);

export type Decision = z.infer<typeof SchemaDecision>;
export const SchemaConfirmacion = z.object({
  revision: z.string(),
  decisiones: z.array(SchemaDecision),
  apartarConflictos: z.boolean()
});
export type Confirmacion = z.infer<typeof SchemaConfirmacion>;

export class RevisionInvalida extends Error {}

type Escrituras = {
  darDeAlta: (materia: MateriaConCodigo) => Promise<void>;
  vincular: (cambio: CambioCodigo) => Promise<boolean>;
  refrescarVistas: () => Promise<void>;
};

/** Aplica las decisiones en la misma transacción y devuelve los códigos apartados. */
export async function resolverRevision(
  plan: PlanCodigos,
  confirmacion: Confirmacion,
  db: Escrituras
) {
  const { decisiones, apartarConflictos } = confirmacion;
  const apartados = new Set([
    ...plan.ambiguos.map((m) => m.codigo),
    ...plan.cambios.map((c) => c.a)
  ]);
  if (apartados.size && !apartarConflictos)
    throw new RevisionInvalida("Falta apartar los conflictos de código.");
  const sinRegistrar = new Map(plan.sinRegistrar.map((m) => [m.codigo, m]));
  const provisorias = new Map(plan.pendientes.map((m) => [m.codigo, m]));
  const altas: MateriaConCodigo[] = [];
  const vinculos: CambioCodigo[] = [];
  for (const decision of decisiones) {
    const materia = sinRegistrar.get(decision.codigo);
    if (!materia) throw new RevisionInvalida("La decisión no corresponde a una materia pendiente.");
    sinRegistrar.delete(decision.codigo);
    switch (decision.accion) {
      case "alta":
        altas.push(materia);
        break;
      case "omitir":
        apartados.add(materia.codigo);
        break;
      case "vincular": {
        const provisoria = provisorias.get(decision.de);
        if (!provisoria) throw new RevisionInvalida("La provisoria elegida no está disponible.");
        provisorias.delete(decision.de);
        vinculos.push({ de: decision.de, a: materia.codigo, nombre: provisoria.nombre });
        break;
      }
    }
  }
  if (sinRegistrar.size)
    throw new RevisionInvalida("Faltan decisiones sobre materias sin registrar.");
  for (const materia of altas) await db.darDeAlta(materia);
  for (const cambio of vinculos) {
    if (!(await db.vincular(cambio)))
      throw new RevisionInvalida("Los códigos cambiaron. Volvé a preparar las ofertas.");
  }
  if (altas.length || vinculos.length) await db.refrescarVistas();
  return apartados;
}
