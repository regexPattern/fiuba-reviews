import type { PlanificacionConOferta } from "./aplicacion";
import type { CatedraRegistrada } from "./catedras";
import type { DocenteEmparejado, DocenteRegistrado } from "@/model/docentes";
import type { DecisionGrafias } from "@/model/preparacion/grafias";
import { ausentesSinNombre, emparejarDocentes } from "@/model/docentes";
import { formatearCuatrimestre, type Cuatrimestre } from "@/model/ofertas";
import { motivoApartada } from "@/model/preparacion/apartadas";
import { deducirCatedras, docentesPublicados } from "@/model/preparacion/deduccion";
import {
  consolidarOfertas,
  estaAlDia,
  type MateriaDeducida,
  type OfertaRecibida
} from "@/model/preparacion/preparacion";

export type OfertaProcesada = {
  carrera: string;
  codigoCarrera: number;
  codigoCuatrimestre: number;
  cuatrimestre: Cuatrimestre;
};

export type Envio = OfertaProcesada & { procesada: boolean; ofertas: OfertaRecibida[] };

export type EleccionAportes = Pick<PlanificacionConOferta, "codigo" | "cuatrimestre" | "aportes">;

export type MateriaAplicada = {
  ultimaActualizacion: Cuatrimestre | null;
  vinculados: DocenteRegistrado[];
  catedras: CatedraRegistrada[];
};

type OfertaCuatrimestral = OfertaRecibida & { cuatrimestre: Cuatrimestre };

type SituacionMateria = "al-dia" | "superada" | "pendiente" | "sin-catedras";

export type MateriaEvaluada = {
  materia: MateriaDeducida;
  aplicada: MateriaAplicada;
  situacion: SituacionMateria;
};

const SIN_APLICAR: MateriaAplicada = { ultimaActualizacion: null, vinculados: [], catedras: [] };

export function buscarOfertasProcesadas(
  envios: Envio[],
  evaluadas: MateriaEvaluada[]
): OfertaProcesada[] {
  const situaciones = new Map(
    evaluadas.map(({ materia, situacion }) => [
      claveMateria(materia.codigo, materia.cuatrimestre),
      situacion
    ])
  );
  return envios.flatMap(({ procesada, ofertas, ...envio }) =>
    !procesada && estaProcesada(ofertas.filter(esCuatrimestral), situaciones) ? [envio] : []
  );
}

function esCuatrimestral(oferta: OfertaRecibida): oferta is OfertaCuatrimestral {
  return oferta.cuatrimestre.numero !== "verano";
}

// Cada cuatrimestre se consolida por separado: una materia ya aplicada no vuelve a estar pendiente
// en las ofertas viejas porque otra carrera mande una más nueva.
export function evaluarMaterias(
  envios: Envio[],
  grafiasPorMateria: ReadonlyMap<string, DecisionGrafias[]>,
  aplicadas: ReadonlyMap<string, MateriaAplicada>,
  elecciones: EleccionAportes[] = []
): MateriaEvaluada[] {
  // Las ofertas ya procesadas pueden aportar docentes exclusivos a otra del mismo cuatri.
  const ofertas = envios.flatMap((e) => e.ofertas).filter(esCuatrimestral);
  const elegidos = new Map(
    elecciones.map((e) => [claveMateria(e.codigo, e.cuatrimestre), e.aportes])
  );
  const porCuatrimestre = Map.groupBy(ofertas, (o) => formatearCuatrimestre(o.cuatrimestre));
  return [...porCuatrimestre.values()]
    .flatMap((delCuatrimestre) => consolidarOfertas(delCuatrimestre, grafiasPorMateria).materias)
    .map((deducida) => {
      const aportes = elegidos.get(claveMateria(deducida.codigo, deducida.cuatrimestre));
      const materia =
        aportes && deducida.carrerasSinElegir.length ? elegirAportes(deducida, aportes) : deducida;
      const aplicada = aplicadas.get(materia.codigo) ?? SIN_APLICAR;
      return { materia, aplicada, situacion: evaluarMateria(materia, aplicada) };
    });
}

function elegirAportes(
  materia: MateriaDeducida,
  aportes: EleccionAportes["aportes"]
): MateriaDeducida {
  const decisiones = { ...materia.decisiones, aportes };
  return { ...materia, decisiones, ...deducirCatedras(materia.aportes, decisiones) };
}

function evaluarMateria(
  materia: MateriaDeducida,
  { ultimaActualizacion, vinculados, catedras }: MateriaAplicada
): SituacionMateria {
  const motivo = motivoApartada(materia, ultimaActualizacion);
  if (motivo === "oferta-anterior") {
    return "superada";
  }
  if (materia.carrerasSinElegir.length) {
    return "pendiente";
  }
  if (motivo) {
    return motivo === "sin-catedras" ? "sin-catedras" : "pendiente";
  }
  const docentes = emparejarDocentes(
    materia.codigo,
    docentesPublicados(materia.aportes),
    vinculados
  ).map(darVinculoPorConfirmado);
  const ausentes = ausentesSinNombre(materia.codigo, docentes, vinculados);
  return estaAlDia(materia, docentes, ausentes, { ultimaActualizacion, catedras })
    ? "al-dia"
    : "pendiente";
}

// La preparación vuelve a preguntar por los vínculos cuyo nombre corto no se parece al nombre SIU,
// como «Ap» o «Re», aunque ya se hayan confirmado al aplicar. Eso no deja pendiente la oferta.
function darVinculoPorConfirmado(docente: DocenteEmparejado): DocenteEmparejado {
  if (docente.estado === "registrado" || docente.motivo !== "nombre-distinto") {
    return docente;
  }
  const { nombreSiu, rol, rolesSiu, anterior } = docente;
  return anterior ? { nombreSiu, rol, rolesSiu, estado: "registrado", docente: anterior } : docente;
}

// Las materias que el sitio excluye no tienen situación porque la consolidación las descarta.
function estaProcesada(
  ofertas: OfertaCuatrimestral[],
  situaciones: ReadonlyMap<string, SituacionMateria>
) {
  const propias = ofertas.flatMap((o) =>
    o.materias.map((m) => situaciones.get(claveMateria(m.codigo, o.cuatrimestre)))
  );
  const tieneResueltas = propias.includes("al-dia") || propias.includes("superada");
  return tieneResueltas && !propias.includes("pendiente");
}

function claveMateria(codigo: string, cuatrimestre: Cuatrimestre) {
  return `${codigo} ${formatearCuatrimestre(cuatrimestre)}`;
}
