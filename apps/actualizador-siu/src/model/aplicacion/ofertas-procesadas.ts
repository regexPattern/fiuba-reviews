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

type SituacionMateria = "aplicada" | "pendiente" | "sin-catedras";

const SIN_APLICAR: MateriaAplicada = { ultimaActualizacion: null, vinculados: [], catedras: [] };

export function buscarOfertasProcesadas(
  envios: Envio[],
  grafiasPorMateria: ReadonlyMap<string, DecisionGrafias[]>,
  aplicadas: ReadonlyMap<string, MateriaAplicada>,
  elecciones: EleccionAportes[] = []
): OfertaProcesada[] {
  // Las ofertas ya procesadas pueden aportar docentes exclusivos a otra del mismo cuatri.
  const leidos = envios.map(({ ofertas, ...envio }) => ({
    ...envio,
    ofertas: ofertas.filter(esCuatrimestral)
  }));
  const situaciones = evaluarMaterias(
    leidos.flatMap((e) => e.ofertas),
    grafiasPorMateria,
    aplicadas,
    elecciones
  );
  return leidos.flatMap(({ procesada, ofertas, ...envio }) =>
    !procesada && estaProcesada(ofertas, situaciones) ? [envio] : []
  );
}

function esCuatrimestral(oferta: OfertaRecibida): oferta is OfertaCuatrimestral {
  return oferta.cuatrimestre.numero !== "verano";
}

// Cada cuatrimestre se consolida por separado: una materia ya aplicada no vuelve a estar pendiente
// en las ofertas viejas porque otra carrera mande una más nueva.
function evaluarMaterias(
  ofertas: OfertaCuatrimestral[],
  grafiasPorMateria: ReadonlyMap<string, DecisionGrafias[]>,
  aplicadas: ReadonlyMap<string, MateriaAplicada>,
  elecciones: EleccionAportes[]
): Map<string, SituacionMateria> {
  const elegidos = new Map(
    elecciones.map((e) => [claveMateria(e.codigo, e.cuatrimestre), e.aportes])
  );
  const porCuatrimestre = Map.groupBy(ofertas, (o) => formatearCuatrimestre(o.cuatrimestre));
  return new Map(
    [...porCuatrimestre.values()]
      .flatMap((delCuatrimestre) => consolidarOfertas(delCuatrimestre, grafiasPorMateria).materias)
      .map((materia) => {
        const clave = claveMateria(materia.codigo, materia.cuatrimestre);
        const aportes = elegidos.get(clave);
        const aplicada = aplicadas.get(materia.codigo) ?? SIN_APLICAR;
        if (!aportes || !materia.carrerasSinElegir.length) {
          return [clave, evaluarMateria(materia, aplicada)] as const;
        }
        const decisiones = { ...materia.decisiones, aportes };
        const elegida = { ...materia, decisiones, ...deducirCatedras(materia.aportes, decisiones) };
        return [clave, evaluarMateria(elegida, aplicada)] as const;
      })
  );
}

function evaluarMateria(
  materia: MateriaDeducida,
  { ultimaActualizacion, vinculados, catedras }: MateriaAplicada
): SituacionMateria {
  const motivo = motivoApartada(materia, ultimaActualizacion);
  if (motivo === "oferta-anterior") {
    return "aplicada";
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
    ? "aplicada"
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
  return propias.includes("aplicada") && !propias.includes("pendiente");
}

function claveMateria(codigo: string, cuatrimestre: Cuatrimestre) {
  return `${codigo} ${formatearCuatrimestre(cuatrimestre)}`;
}
