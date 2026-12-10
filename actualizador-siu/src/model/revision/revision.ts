import type { ResumenCodigos } from "@/model/codigos";
import type { MateriaEnRevision } from "@/model/docentes";
import type { MateriaPreparada } from "@/model/preparacion/preparacion";

export type Decision =
  | { codigo: string; accion: "alta" | "omitir" }
  | { codigo: string; accion: "vincular"; de: string };

export type Confirmacion = { decisiones: Decision[]; apartarConflictos: boolean };

/**
 * Devuelve las materias del paso 2 según las decisiones del paso 1. Las vinculadas siguen con el
 * código de la no identificada en la base, así que llevan los docentes emparejados con los de esa.
 * Las omitidas y las que tienen conflictos de código quedan fuera.
 */
export function resolverRevision(
  materias: MateriaPreparada[],
  codigos: ResumenCodigos,
  { decisiones, apartarConflictos }: Confirmacion
): MateriaEnRevision[] {
  const apartados = new Set([
    ...codigos.ambiguos.map((m) => m.codigo),
    ...codigos.fallidos.map((c) => c.a)
  ]);
  if (apartados.size && !apartarConflictos)
    throw new Error("Falta apartar los conflictos de código.");
  const sinRegistrar = new Set(codigos.sinRegistrar.map((m) => m.codigo));
  const noIdentificadas = new Set(codigos.pendientes.map((m) => m.codigo));
  const vinculos = new Map<string, string>();
  for (const decision of decisiones) {
    if (!sinRegistrar.delete(decision.codigo))
      throw new Error("La decisión no corresponde a una materia pendiente.");
    if (decision.accion === "omitir") apartados.add(decision.codigo);
    if (decision.accion === "vincular") {
      if (!noIdentificadas.delete(decision.de))
        throw new Error("La materia sin identificar elegida no está disponible.");
      vinculos.set(decision.codigo, decision.de);
    }
  }
  if (sinRegistrar.size) throw new Error("Faltan decisiones sobre materias sin registrar.");
  return materias.flatMap(({ docentes, ...materia }) =>
    apartados.has(materia.codigo)
      ? []
      : [{ ...materia, docentes: docentes[vinculos.get(materia.codigo) ?? materia.codigo] ?? [] }]
  );
}
