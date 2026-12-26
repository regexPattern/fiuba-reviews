import type { ComisionUnificada, VersionComision } from "@/model/ofertas";
import type { Rol } from "@/model/roles";
import { avisarCambiosDeComision } from "./avisos/cambios-de-comision";
import {
  avisarEstructurasDistintas,
  avisarIdentidadesDudosas,
  avisarPosiblesCorrespondencias
} from "./avisos/identidad";
import { avisarInternacionales } from "./avisos/internacionales";
import { avisarFaltanDocentes, avisarPorDesignar } from "./avisos/publicacion";
import { agruparPublicadas } from "./avisos/publicadas";
import { avisarRolesDesconocidos, avisarRolesDistintos } from "./avisos/roles";

export type ComisionCitada = { nombre: string; carreras: string[]; docentes: string[] };

/** Casos para mirar en la revisión. Son informativos: no cambian las cátedras deducidas. */
export type AvisoRevision =
  | {
      tipo: "cambio-de-comision";
      nombreSiu: string;
      ubicaciones: { comision: string; carreras: string[] }[];
      superposiciones: string[];
    }
  | {
      tipo: "identidad-dudosa";
      motivo: "repetida" | "horarios-incompatibles";
      versiones: { nombre: string; carrera: string; horarios: string[]; docentes: string[] }[];
    }
  | { tipo: "posible-correspondencia"; comisiones: ComisionCitada[]; estanAgrupadas: boolean }
  | {
      tipo: "estructura-distinta";
      comision: string;
      anidadaEn: string[];
      separadaEn: string[];
      subcomisiones: string[];
    }
  | { tipo: "faltan-docentes"; comision: string; subcomision?: string; quedaVacia: boolean }
  | { tipo: "por-designar"; texto: string; comisiones: string[] }
  | { tipo: "posible-cupo-internacional"; variante: ComisionCitada; otras: ComisionCitada[] }
  | { tipo: "posible-inscripcion-comun"; variante: ComisionCitada; otras: ComisionCitada[] }
  | {
      tipo: "roles-distintos";
      nombreSiu: string;
      comision: string;
      roles: { rol: Rol; carreras: string[] }[];
    }
  | { tipo: "rol-desconocido"; nombreSiu: string; roles: string[] };

export type AvisoRevisionDe<Tipo extends AvisoRevision["tipo"]> = Extract<
  AvisoRevision,
  { tipo: Tipo }
>;

export function detectarAvisos(
  comisiones: ComisionUnificada[],
  representante: (nombre: string) => string
): AvisoRevision[] {
  const unificadas = comisiones.map(({ nombre, versiones }) => ({
    nombre,
    versiones: versiones.map((v) => renombrarDocentes(v, representante))
  }));
  const versiones = unificadas.flatMap((c) => c.versiones);
  const publicadas = agruparPublicadas(versiones);
  return [
    ...avisarCambiosDeComision(publicadas),
    ...avisarIdentidadesDudosas(publicadas),
    ...avisarPosiblesCorrespondencias(publicadas),
    ...avisarEstructurasDistintas(publicadas),
    ...avisarFaltanDocentes(publicadas),
    ...avisarPorDesignar(publicadas),
    ...avisarInternacionales(publicadas),
    ...avisarRolesDistintos(unificadas),
    ...avisarRolesDesconocidos(versiones)
  ];
}

function renombrarDocentes(
  version: VersionComision,
  representante: (nombre: string) => string
): VersionComision {
  const renombrar = <T extends Pick<VersionComision, "docentes">>(parte: T): T => ({
    ...parte,
    docentes: parte.docentes.map((d) => ({ ...d, nombre: representante(d.nombre) }))
  });
  return { ...renombrar(version), subcomisiones: version.subcomisiones.map(renombrar) };
}
