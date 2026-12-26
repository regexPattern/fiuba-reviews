import type { CatedraRegistrada } from "./catedras";
import type { DocenteEmparejado, DocenteRegistrado } from "@/model/docentes";
import type { DecisionGrafias } from "@/model/preparacion/grafias";
import type { Materia } from "@fiuba-reviews/parser-siu";
import { ausentesSinNombre, emparejarDocentes } from "@/model/docentes";
import { compararCuatrimestres, formatearCuatrimestre, type Cuatrimestre } from "@/model/ofertas";
import { motivoApartada } from "@/model/preparacion/apartadas";
import { docentesPublicados } from "@/model/preparacion/deduccion";
import {
  consolidarOfertas,
  estaAlDia,
  reconocerAportesAplicados,
  type MateriaDeducida,
  type OfertaRecibida
} from "@/model/preparacion/preparacion";

export type Envio = { carrera: string; codigoCarrera: number; ofertas: OfertaRecibida[] };

export type OfertaProcesada = {
  carrera: string;
  codigoCarrera: number;
  cuatrimestre: Cuatrimestre;
  materias: Materia[];
};

/** Lo que hay en la base sobre una materia después de aplicar la revisión. */
export type MateriaAplicada = {
  ultimaActualizacion: Cuatrimestre | null;
  vinculados: DocenteRegistrado[];
  catedras: CatedraRegistrada[];
};

type OfertaCuatrimestral = OfertaRecibida & { cuatrimestre: Cuatrimestre };

type SituacionMateria = "aplicada" | "pendiente" | "sin-catedras";

const SIN_APLICAR: MateriaAplicada = { ultimaActualizacion: null, vinculados: [], catedras: [] };

/**
 * Un envío puede traer varios cuatrimestres: se registra con el más reciente, pero solo si no
 * queda nada pendiente en ninguno. Si no tiene ninguna materia utilizable sigue pendiente, para
 * que la carrera no figure al día sin haber aportado nada.
 */
export function buscarOfertasProcesadas(
  envios: Envio[],
  grafiasPorMateria: ReadonlyMap<string, DecisionGrafias[]>,
  aplicadas: ReadonlyMap<string, MateriaAplicada>
): OfertaProcesada[] {
  const enviosLeidos = envios.flatMap(leerEnvio);
  const situaciones = evaluarMaterias(
    enviosLeidos.flatMap((e) => e.ofertas),
    grafiasPorMateria,
    aplicadas
  );

  // Dos envíos de una carrera pueden terminar en el mismo cuatrimestre aunque se hayan recibido
  // con etiquetas distintas. Como comparten el registro, se procesan juntos.
  const porRegistro = Map.groupBy(
    enviosLeidos,
    (e) => `${e.codigoCarrera} ${formatearCuatrimestre(e.cuatrimestre)}`
  );
  return [...porRegistro.values()].flatMap((grupo) => {
    const ofertas = grupo.flatMap((e) => e.ofertas);
    if (!estaProcesada(ofertas, situaciones)) {
      return [];
    }
    const { carrera, codigoCarrera, cuatrimestre } = grupo[0]!;
    const materias = ofertas
      .filter((o) => compararCuatrimestres(o.cuatrimestre, cuatrimestre) === 0)
      .flatMap((o) => o.materias);
    return [{ carrera, codigoCarrera, cuatrimestre, materias }];
  });
}

function leerEnvio({ carrera, codigoCarrera, ofertas }: Envio) {
  const conMaterias = ofertas.filter(esCuatrimestral).filter((o) => o.materias.length > 0);
  const [ultima] = conMaterias.toSorted((a, b) =>
    compararCuatrimestres(b.cuatrimestre, a.cuatrimestre)
  );
  return ultima
    ? [{ carrera, codigoCarrera, cuatrimestre: ultima.cuatrimestre, ofertas: conMaterias }]
    : [];
}

function esCuatrimestral(oferta: OfertaRecibida): oferta is OfertaCuatrimestral {
  return oferta.cuatrimestre.numero !== "verano";
}

// Cada cuatrimestre se consolida por separado: una materia ya aplicada no vuelve a estar pendiente
// en las ofertas viejas porque otra carrera mande una más nueva.
function evaluarMaterias(
  ofertas: OfertaCuatrimestral[],
  grafiasPorMateria: ReadonlyMap<string, DecisionGrafias[]>,
  aplicadas: ReadonlyMap<string, MateriaAplicada>
): Map<string, SituacionMateria> {
  const porCuatrimestre = Map.groupBy(ofertas, (o) => formatearCuatrimestre(o.cuatrimestre));
  return new Map(
    [...porCuatrimestre.values()]
      .flatMap((delCuatrimestre) => consolidarOfertas(delCuatrimestre, grafiasPorMateria).materias)
      .map((materia) => [
        claveMateria(materia.codigo, materia.cuatrimestre),
        evaluarMateria(materia, aplicadas.get(materia.codigo) ?? SIN_APLICAR)
      ])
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
  if (motivo) {
    return motivo === "sin-catedras" ? "sin-catedras" : "pendiente";
  }
  const docentes = emparejarDocentes(
    materia.codigo,
    docentesPublicados(materia.aportes),
    vinculados
  ).map(darVinculoPorConfirmado);
  const ausentes = ausentesSinNombre(materia.codigo, docentes, vinculados);
  const esAplicada = (m: MateriaDeducida) =>
    estaAlDia(m, docentes, ausentes, { ultimaActualizacion, catedras });
  return esAplicada(reconocerAportesAplicados(materia, esAplicada)) ? "aplicada" : "pendiente";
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
