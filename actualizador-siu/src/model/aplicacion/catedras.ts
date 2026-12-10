import type { Catedra } from "@/model/ofertas";
import { rolPrincipal, type Rol } from "@/model/docentes";
import { normalizarNombre } from "@/model/nombres";

/** Cátedra de la materia en la base, con los códigos de sus docentes. */
export type CatedraRegistrada = { codigo: string; activa: boolean; docentes: string[] };

export type DocenteEnCatedra = { codigo: string; rol: Rol | null };

export type PlanCatedras = {
  /** Cátedras de la base que siguen en la oferta, con los roles que tienen ahora. */
  activar: { codigo: string; docentes: DocenteEnCatedra[] }[];
  crear: { docentes: DocenteEnCatedra[] }[];
  /** Cátedras activas que ya no están en la oferta. */
  desactivar: string[];
};

function firmar(codigos: Iterable<string>) {
  return [...new Set(codigos)].toSorted().join("\n");
}

/**
 * Decide qué cátedras de la materia quedan activas según la oferta. Una cátedra de la oferta se
 * reconoce en la base por el conjunto de docentes y no por sus nombres: los del SIU y los de la
 * base pueden cambiar, pero el vínculo de cada nombre del SIU con su docente se mantiene. Así una
 * cátedra que vuelve conserva su código, y con él sus URLs.
 *
 * `codigos` lleva el código del docente de la base para cada nombre del SIU normalizado.
 */
export function planificarCatedras(
  catedras: Pick<Catedra, "docentes">[],
  codigos: ReadonlyMap<string, string>,
  registradas: CatedraRegistrada[]
): PlanCatedras {
  const ofertadas = new Map<string, Map<string, (string | null)[]>>();
  for (const catedra of catedras) {
    const roles = new Map<string, (string | null)[]>();
    for (const { nombre, rol } of catedra.docentes) {
      const codigo = codigos.get(normalizarNombre(nombre));
      if (!codigo) throw new Error(`Falta resolver al docente ${nombre}.`);
      roles.set(codigo, [...(roles.get(codigo) ?? []), rol]);
    }
    const firma = firmar(roles.keys());
    // Dos nombres del SIU vinculados al mismo docente pueden dar la misma cátedra dos veces.
    const previa = ofertadas.get(firma);
    if (previa) for (const [codigo, r] of roles) previa.get(codigo)!.push(...r);
    else ofertadas.set(firma, roles);
  }

  // Si la base tiene cátedras repetidas, se reutiliza la activa para no cambiarle el código.
  const porFirma = new Map<string, CatedraRegistrada>();
  for (const registrada of registradas.toSorted((a, b) => Number(b.activa) - Number(a.activa))) {
    const firma = firmar(registrada.docentes);
    if (!porFirma.has(firma)) porFirma.set(firma, registrada);
  }

  const plan: PlanCatedras = { activar: [], crear: [], desactivar: [] };
  for (const [firma, roles] of ofertadas) {
    const docentes = [...roles].map(([codigo, r]) => ({ codigo, rol: rolPrincipal(r) }));
    const registrada = porFirma.get(firma);
    if (registrada) plan.activar.push({ codigo: registrada.codigo, docentes });
    else plan.crear.push({ docentes });
  }
  const activadas = new Set(plan.activar.map((c) => c.codigo));
  plan.desactivar = registradas
    .filter((c) => c.activa && !activadas.has(c.codigo))
    .map((c) => c.codigo);
  return plan;
}
