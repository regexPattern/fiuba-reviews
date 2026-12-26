import type { MateriaConOferta } from "./materia-con-oferta";
import type { DocenteEmparejado } from "@/model/docentes";
import type { CatedraConNombres } from "@/model/preparacion/preparacion";
import { planificarCatedras } from "@/model/aplicacion/catedras";
import { normalizarNombre } from "@/model/nombres";
import { mapearRol, prioridadRol } from "@/model/roles";

export const DOCENTE_NUEVO = "nuevo";

/** `null` mientras falte elegir a alguien: con docentes sin destino, el número sería engañoso. */
export function catedrasPorDesactivar(
  { docentes, codigoEnBase, catedras, catedrasRegistradas }: MateriaConOferta,
  elegidos: Readonly<Record<string, string>>
): string[] | null {
  const destinos = new Map<string, string>();
  for (const docente of docentes) {
    const destino = destinoElegido(docente, elegidos[docente.nombreSiu], codigoEnBase);
    if (destino) {
      destinos.set(normalizarNombre(docente.nombreSiu), destino);
    }
  }
  const tienenDestino = catedras.every((c) =>
    c.docentes.every((d) => destinos.has(normalizarNombre(d.nombre)))
  );
  if (!tienenDestino || new Set(destinos.values()).size < destinos.size) {
    return null;
  }
  const { desactivar } = planificarCatedras(catedras, destinos, catedrasRegistradas);
  return catedrasRegistradas.filter((c) => desactivar.includes(c.codigo)).map(nombrarCatedra);
}

export function nombrarCatedra({ docentes }: CatedraConNombres) {
  return docentes
    .toSorted((a, b) => prioridadRol(mapearRol(a.rol)) - prioridadRol(mapearRol(b.rol)))
    .map((d) => d.nombre)
    .join("-");
}

function destinoElegido(
  docente: DocenteEmparejado,
  elegido: string | undefined,
  codigoEnBase: string
): string | undefined {
  if (docente.estado === "registrado") {
    return docente.docente.codigo;
  }
  const { nombreSiu, anterior, candidatos } = docente;
  if (!elegido || elegido === anterior?.codigo) {
    return elegido;
  }
  const candidato = candidatos.find((c) => c.codigo === elegido);
  if (elegido !== DOCENTE_NUEVO && !candidato) {
    return undefined;
  }
  // Las altas y las copias reciben un código recién al aplicar, así que nunca están en la base.
  return candidato?.codigoMateria === codigoEnBase ? elegido : `sin-codigo:${nombreSiu}`;
}
