import type { SincronizacionCodigos } from "@/model/codigos";
import type { MateriaEnRevision } from "@/model/docentes";
import type { MateriaPreparada } from "@/model/preparacion/preparacion";

export type Decision =
  | { codigo: string; accion: "alta" | "omitir" }
  | { codigo: string; accion: "vincular"; de: string };

export type Confirmacion = { decisiones: Decision[]; apartarConflictos: boolean };

/**
 * Devuelve las materias que quedan fuera de la revisión y la no identificada a la que se vincula
 * cada materia. Falla si las decisiones no cubren exactamente a las materias sin registrar.
 */
export function resolverDecisiones(
  sincronizacionCodigos: SincronizacionCodigos,
  { decisiones, apartarConflictos }: Confirmacion
) {
  const apartados = new Set([
    ...sincronizacionCodigos.ambiguos.map((m) => m.codigo),
    ...sincronizacionCodigos.fallidos.map((c) => c.a)
  ]);
  if (apartados.size && !apartarConflictos) {
    throw new Error("Falta apartar los conflictos de código.");
  }

  const sinRegistrar = new Set(sincronizacionCodigos.sinRegistrar.map((m) => m.codigo));
  const noIdentificadas = new Set(sincronizacionCodigos.pendientes.map((m) => m.codigo));
  const vinculos = new Map<string, string>();
  for (const decision of decisiones) {
    if (!sinRegistrar.delete(decision.codigo)) {
      throw new Error("La decisión no corresponde a una materia pendiente.");
    }
    if (decision.accion === "omitir") {
      apartados.add(decision.codigo);
    }
    if (decision.accion === "vincular") {
      if (!noIdentificadas.delete(decision.de)) {
        throw new Error("La materia sin identificar elegida no está disponible.");
      }
      vinculos.set(decision.codigo, decision.de);
    }
  }
  if (sinRegistrar.size) {
    throw new Error("Faltan decisiones sobre materias sin registrar.");
  }
  return { apartados, vinculos };
}

export function resolverRevision(
  materias: MateriaPreparada[],
  sincronizacionCodigos: SincronizacionCodigos,
  confirmacion: Confirmacion
): MateriaEnRevision[] {
  const { apartados, vinculos } = resolverDecisiones(sincronizacionCodigos, confirmacion);
  return materias.flatMap(({ docentes, ...materia }) =>
    apartados.has(materia.codigo)
      ? []
      : [{ ...materia, docentes: docentes[vinculos.get(materia.codigo) ?? materia.codigo] ?? [] }]
  );
}
