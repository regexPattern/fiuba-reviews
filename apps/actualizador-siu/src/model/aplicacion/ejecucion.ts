import type { CambioCodigo, MateriaConCodigo } from "@/model/codigos";
import type { DocenteRegistrado } from "@/model/docentes";
import { normalizarNombre } from "@/model/nombres";
import {
  ConflictoAplicacion,
  verificarPlanificacion,
  type AccionDocente,
  type NombreGenerado,
  type PlanificacionMateria
} from "./aplicacion";
import { planificarCatedras, type CatedraRegistrada, type PlanificacionCatedras } from "./catedras";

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
  aplicarCatedras: (codigoMateria: string, planificacion: PlanificacionCatedras) => Promise<void>;
  marcarActualizacion: (
    codigoMateria: string,
    cuatrimestre: PlanificacionMateria["cuatrimestre"]
  ) => Promise<void>;
};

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
  planificacion: PlanificacionMateria,
  dependencias: DependenciasAplicacion
): Promise<PlanificacionCatedras> {
  const { codigo } = planificacion;
  if (planificacion.esAlta) {
    await dependencias.darDeAltaMateria(
      { codigo, nombre: planificacion.nombre },
      planificacion.carreras
    );
  } else if (planificacion.codigoEnBase !== codigo) {
    const cambio = { de: planificacion.codigoEnBase, a: codigo, nombre: planificacion.nombre };
    if (!(await dependencias.cambiarCodigoMateria(cambio))) {
      throw new ConflictoAplicacion(`No se pudo pasar ${cambio.de} a ${codigo}.`);
    }
  }
  verificarPlanificacion(planificacion, await dependencias.getDocentesRegistrados(codigo));

  // Se desvincula antes de vincular porque el nombre del SIU es único por materia y otro docente
  // puede tomar el que se libera.
  for (const accion of planificacion.docentes) {
    if ("desvinculo" in accion && accion.desvinculo && !accion.desvinculo.mover) {
      await dependencias.desvincularDocente(accion.desvinculo.codigo);
    }
  }

  const codigos = new Map<string, string>();
  for (const accion of planificacion.docentes) {
    codigos.set(
      normalizarNombre(accion.nombreSiu),
      await aplicarAccion(accion, codigo, dependencias)
    );
  }

  const catedras = planificarCatedras(
    planificacion.catedras,
    codigos,
    await dependencias.getCatedrasRegistradas(codigo)
  );
  await dependencias.aplicarCatedras(codigo, catedras);
  await dependencias.marcarActualizacion(codigo, planificacion.cuatrimestre);
  return catedras;
}
