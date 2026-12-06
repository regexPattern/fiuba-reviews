import type { DocenteRegistrado } from "./docentes";
import { z } from "zod";
import { normalizarNombre } from "./nombres";

const texto = z.string().refine((s) => s.trim().length > 0);
const SchemaDocente = z.object({
  codigo: z.uuid(),
  nombre: texto,
  codigoMateria: texto,
  nombreSiu: texto.nullable()
});

export const SchemaReasignacion = z.object({
  confirmada: z.literal(true),
  nombreSiu: texto,
  anterior: SchemaDocente,
  destino: z.discriminatedUnion("tipo", [
    z.object({ tipo: z.literal("existente"), docente: SchemaDocente }),
    z.object({ tipo: z.literal("nuevo"), nombre: texto })
  ])
});
export type Reasignacion = z.infer<typeof SchemaReasignacion>;
export class ConflictoReasignacion extends Error {}

function verificarDocente(esperado: DocenteRegistrado, disponibles: DocenteRegistrado[]) {
  const actual = disponibles.find((d) => d.codigo === esperado.codigo);
  if (
    !actual ||
    actual.codigoMateria !== esperado.codigoMateria ||
    actual.nombre !== esperado.nombre ||
    actual.nombreSiu !== esperado.nombreSiu
  ) {
    throw new ConflictoReasignacion("El docente cambió o ya no está disponible para esta materia.");
  }
}

/** Resuelve el destino local a partir de los docentes propios y las equivalencias vigentes. */
export function planificarReasignacion(
  { anterior, destino, nombreSiu }: Reasignacion,
  disponibles: DocenteRegistrado[]
) {
  verificarDocente(anterior, disponibles);
  const propios = disponibles.filter((d) => d.codigoMateria === anterior.codigoMateria);
  const nombre = normalizarNombre(nombreSiu);
  const titulares = propios.filter((d) => {
    if (!d.nombreSiu) return false;
    const alias = normalizarNombre(d.nombreSiu);
    return alias === nombre || (alias.includes(" ") && nombre.startsWith(alias));
  });
  if (titulares.length !== 1 || titulares[0]?.codigo !== anterior.codigo) {
    throw new ConflictoReasignacion("No hay un único vínculo anterior para ese nombre del SIU.");
  }
  if (destino.tipo === "existente") {
    verificarDocente(destino.docente, disponibles);
    if (destino.docente.codigoMateria === anterior.codigoMateria) {
      if (destino.docente.nombreSiu !== null) {
        throw new ConflictoReasignacion("El destino ya tiene un vínculo con el SIU.");
      }
      return { tipo: "propio", codigo: destino.docente.codigo } as const;
    }
    if (disponibles.find((d) => d.codigo === destino.docente.codigo)?.estaCopiado) {
      throw new ConflictoReasignacion("El docente ya tiene una copia en la materia.");
    }
  }
  const nombreDestino = destino.tipo === "nuevo" ? destino.nombre.trim() : destino.docente.nombre;
  if (propios.some((d) => normalizarNombre(d.nombre) === normalizarNombre(nombreDestino))) {
    throw new ConflictoReasignacion("Ya hay un docente con ese nombre en la materia.");
  }
  return destino.tipo === "nuevo"
    ? ({ tipo: "alta", nombre: nombreDestino } as const)
    : ({ tipo: "copiar", codigo: destino.docente.codigo } as const);
}

/**
 * Devuelve las reasignaciones que siguen valiendo: las confirmadas para la elección que sigue
 * vigente. Si después se elige otro docente, la reasignación se descarta.
 */
export function filtrarReasignaciones(
  elegidos: Record<string, Record<string, string>>,
  reasignaciones: Record<string, Record<string, string>>
): Record<string, Record<string, string>> {
  return Object.fromEntries(
    Object.entries(reasignaciones).flatMap(([codigo, porNombre]) => {
      const vigentes = Object.entries(porNombre).filter(
        ([nombreSiu, valor]) => elegidos[codigo]?.[nombreSiu] === valor
      );
      return vigentes.length ? [[codigo, Object.fromEntries(vigentes)]] : [];
    })
  );
}
