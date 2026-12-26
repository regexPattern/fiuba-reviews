import { normalizarNombre } from "@/model/nombres";
import { firmaCatedra, type Catedra } from "@/model/ofertas";
import { mapearRol, rolPrincipal, type Rol } from "@/model/roles";

export type DocenteEnCatedra = { codigo: string; rol: Rol | null };

export type CatedraRegistrada = {
  codigo: string;
  activa: boolean;
  docentes: { codigo: string; rol: string | null }[];
};

export type PlanificacionCatedras = {
  activar: { codigo: string; docentes: DocenteEnCatedra[] }[];
  crear: { docentes: DocenteEnCatedra[] }[];
  desactivar: string[];
};

function agruparPorDocentes(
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
    const firma = firmaCatedra(roles.keys());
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
): PlanificacionCatedras {
  const registradasPorFirma = new Map<string, CatedraRegistrada>();
  for (const registrada of registradas.toSorted((a, b) => Number(b.activa) - Number(a.activa))) {
    const firma = firmaCatedra(registrada.docentes.map((d) => d.codigo));
    if (!registradasPorFirma.has(firma)) {
      registradasPorFirma.set(firma, registrada);
    }
  }

  const planificacion: PlanificacionCatedras = { activar: [], crear: [], desactivar: [] };
  for (const [firma, docentes] of agruparPorDocentes(catedras, codigos)) {
    const registrada = registradasPorFirma.get(firma);
    if (registrada) {
      planificacion.activar.push({
        codigo: registrada.codigo,
        docentes: conservarRolesDesconocidos(docentes, registrada)
      });
    } else {
      planificacion.crear.push({ docentes });
    }
  }
  const activadas = new Set(planificacion.activar.map((c) => c.codigo));
  planificacion.desactivar = registradas
    .filter((c) => c.activa && !activadas.has(c.codigo))
    .map((c) => c.codigo);
  return planificacion;
}

function conservarRolesDesconocidos(docentes: DocenteEnCatedra[], registrada: CatedraRegistrada) {
  const roles = new Map(registrada.docentes.map((d) => [d.codigo, mapearRol(d.rol)]));
  return docentes.map((d) => ({ ...d, rol: d.rol ?? roles.get(d.codigo) ?? null }));
}

export function cambiaCatedras(
  { activar, crear, desactivar }: PlanificacionCatedras,
  registradas: CatedraRegistrada[]
): boolean {
  if (crear.length || desactivar.length) {
    return true;
  }
  const porCodigo = new Map(registradas.map((c) => [c.codigo, c]));
  return activar.some(({ codigo, docentes }) => {
    const registrada = porCodigo.get(codigo)!;
    const roles = new Map(registrada.docentes.map((d) => [d.codigo, d.rol]));
    return !registrada.activa || docentes.some((d) => roles.get(d.codigo) !== d.rol);
  });
}
