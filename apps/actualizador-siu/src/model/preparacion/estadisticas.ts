import type { AporteOferta } from "./unificacion";
import type { MateriaConCodigo } from "@/model/codigos";
import type { MateriaListada, Resolucion } from "@/model/ofertas";
import { normalizarNombre } from "@/model/nombres";

export type EstadisticasConsolidacion = {
  ofertasEnUso: AporteOferta[];
  ofertasSinUso: AporteOferta[];
  estrategias: { resolucion: Resolucion; materias: number; catedras: number }[];
  catedras: number;
  docentes: number;
  sinCatedras: MateriaConCodigo[];
};

export function calcularEstadisticasConsolidacion({
  ofertas,
  materias
}: {
  ofertas: AporteOferta[];
  materias: MateriaListada[];
}): EstadisticasConsolidacion {
  return {
    ofertasEnUso: ofertas.filter((o) => o.materias > 0),
    ofertasSinUso: ofertas.filter((o) => o.materias === 0),
    estrategias: Array.from(
      Map.groupBy(materias, (materia) => materia.resolucion),
      ([resolucion, grupo]) => ({
        resolucion,
        materias: grupo.length,
        catedras: grupo.reduce((total, materia) => total + materia.catedras.length, 0)
      })
    ),
    catedras: materias.reduce((total, m) => total + m.catedras.length, 0),
    docentes: new Set(
      materias.flatMap((m) =>
        m.catedras.flatMap((c) => c.docentes.map((d) => normalizarNombre(d.nombre)))
      )
    ).size,
    sinCatedras: materias
      .filter((m) => m.catedras.length === 0)
      .map(({ codigo, nombre }) => ({ codigo, nombre }))
  };
}
