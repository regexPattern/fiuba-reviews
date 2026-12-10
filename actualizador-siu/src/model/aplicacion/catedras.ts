import type { Catedra } from "@/model/ofertas";
import { rolPrincipal, type Rol } from "@/model/docentes";
import { normalizarNombre } from "@/model/nombres";

export type CatedraRegistrada = { codigo: string; activa: boolean; docentes: string[] };

export type DocenteEnCatedra = { codigo: string; rol: Rol | null };

export type PlanCatedras = {
  activar: { codigo: string; docentes: DocenteEnCatedra[] }[];
  crear: { docentes: DocenteEnCatedra[] }[];
  desactivar: string[];
};

function firmar(codigos: Iterable<string>) {
  return [...new Set(codigos)].toSorted().join("\n");
}

export function agruparPorDocentes(
  catedras: Pick<Catedra, "docentes">[],
  codigos: ReadonlyMap<string, string>
): Map<string, DocenteEnCatedra[]> {
  const rolesPorFirma = new Map<string, Map<string, (string | null)[]>>();
  for (const catedra of catedras) {
    const roles = new Map<string, (string | null)[]>();
    for (const { nombre, rol } of catedra.docentes) {
      const codigo = codigos.get(normalizarNombre(nombre));
      if (!codigo) {
        throw new Error(`Falta resolver al docente ${nombre}.`);
      }
      roles.set(codigo, [...(roles.get(codigo) ?? []), rol]);
    }
    const firma = firmar(roles.keys());
    const previa = rolesPorFirma.get(firma);
    if (previa) {
      for (const [codigo, r] of roles) {
        previa.get(codigo)!.push(...r);
      }
    } else {
      rolesPorFirma.set(firma, roles);
    }
  }
  return new Map(
    [...rolesPorFirma].map(([firma, roles]) => [
      firma,
      [...roles].map(([codigo, r]) => ({ codigo, rol: rolPrincipal(r) }))
    ])
  );
}

export function planificarCatedras(
  catedras: Pick<Catedra, "docentes">[],
  codigos: ReadonlyMap<string, string>,
  registradas: CatedraRegistrada[]
): PlanCatedras {
  const registradasPorFirma = new Map<string, CatedraRegistrada>();
  for (const registrada of registradas.toSorted((a, b) => Number(b.activa) - Number(a.activa))) {
    const firma = firmar(registrada.docentes);
    if (!registradasPorFirma.has(firma)) {
      registradasPorFirma.set(firma, registrada);
    }
  }

  const plan: PlanCatedras = { activar: [], crear: [], desactivar: [] };
  for (const [firma, docentes] of agruparPorDocentes(catedras, codigos)) {
    const registrada = registradasPorFirma.get(firma);
    if (registrada) {
      plan.activar.push({ codigo: registrada.codigo, docentes });
    } else {
      plan.crear.push({ docentes });
    }
  }
  const activadas = new Set(plan.activar.map((c) => c.codigo));
  plan.desactivar = registradas
    .filter((c) => c.activa && !activadas.has(c.codigo))
    .map((c) => c.codigo);
  return plan;
}
