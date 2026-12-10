import type { CambioCodigo, MateriaConCodigo } from "@/model/codigos";
import type { DocenteRegistrado } from "@/model/docentes";
import { normalizarNombre } from "@/model/nombres";
import {
  ConflictoAplicacion,
  verificarPlan,
  type AccionDocente,
  type NombreGenerado,
  type PlanMateria
} from "./aplicacion";
import { planificarCatedras, type CatedraRegistrada, type PlanCatedras } from "./catedras";

export type DependenciasAplicacion = {
  darDeAltaMateria: (materia: MateriaConCodigo, carreras: string[]) => Promise<void>;
  cambiarCodigoMateria: (cambio: CambioCodigo) => Promise<boolean>;
  getDocentesRegistrados: (codigoMateria: string) => Promise<DocenteRegistrado[]>;
  darDeAltaDocente: (nombre: NombreGenerado, codigoMateria: string) => Promise<string>;
  copiarDocente: (codigo: string, codigoMateria: string) => Promise<string>;
  vincularDocente: (codigo: string, nombreSiu: string) => Promise<void>;
  revincularDocente: (codigo: string, nombreSiu: string) => Promise<void>;
  desvincularDocente: (codigo: string) => Promise<void>;
  transferirVinculo: (transferencia: { nombreSiu: string; de: string; a: string }) => Promise<void>;
  getCatedrasRegistradas: (codigoMateria: string) => Promise<CatedraRegistrada[]>;
  aplicarCatedras: (codigoMateria: string, plan: PlanCatedras) => Promise<void>;
  marcarActualizacion: (
    codigoMateria: string,
    cuatrimestre: PlanMateria["cuatrimestre"]
  ) => Promise<void>;
};

/** Devuelve el código del docente que queda vinculado al nombre del SIU después de la acción. */
async function aplicarAccion(
  accion: AccionDocente,
  codigoMateria: string,
  dependencias: DependenciasAplicacion
) {
  const { nombreSiu } = accion;
  let destino: string;
  switch (accion.tipo) {
    case "mantener":
      return accion.codigo;
    case "revincular":
      await dependencias.revincularDocente(accion.codigo, nombreSiu);
      return accion.codigo;
    case "vincular":
      destino = accion.codigo;
      break;
    case "copiar":
      destino = await dependencias.copiarDocente(accion.codigo, codigoMateria);
      break;
    case "alta":
      destino = await dependencias.darDeAltaDocente(accion.nombre, codigoMateria);
      break;
  }
  if (accion.desvinculo?.mover) {
    await dependencias.transferirVinculo({ nombreSiu, de: accion.desvinculo.codigo, a: destino });
  } else {
    await dependencias.vincularDocente(destino, nombreSiu);
  }
  return destino;
}

export async function aplicarMateria(
  plan: PlanMateria,
  dependencias: DependenciasAplicacion
): Promise<PlanCatedras> {
  const { codigo } = plan;
  if (plan.esAlta) {
    await dependencias.darDeAltaMateria({ codigo, nombre: plan.nombre }, plan.carreras);
  } else if (plan.codigoEnBase !== codigo) {
    const cambio = { de: plan.codigoEnBase, a: codigo, nombre: plan.nombre };
    if (!(await dependencias.cambiarCodigoMateria(cambio))) {
      throw new ConflictoAplicacion(`No se pudo pasar ${cambio.de} a ${codigo}.`);
    }
  }
  verificarPlan(plan, await dependencias.getDocentesRegistrados(codigo));

  // Se desvincula antes de vincular porque el nombre del SIU es único por materia y otro docente
  // puede tomar el que se libera.
  for (const accion of plan.docentes) {
    if ("desvinculo" in accion && accion.desvinculo && !accion.desvinculo.mover) {
      await dependencias.desvincularDocente(accion.desvinculo.codigo);
    }
  }

  const codigos = new Map<string, string>();
  for (const accion of plan.docentes) {
    codigos.set(
      normalizarNombre(accion.nombreSiu),
      await aplicarAccion(accion, codigo, dependencias)
    );
  }

  const catedras = planificarCatedras(
    plan.catedras,
    codigos,
    await dependencias.getCatedrasRegistradas(codigo)
  );
  await dependencias.aplicarCatedras(codigo, catedras);
  await dependencias.marcarActualizacion(codigo, plan.cuatrimestre);
  return catedras;
}
