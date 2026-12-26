import type { MateriaConCodigo, SincronizacionCodigos } from "@/model/codigos";
import type { DecisionGrafias } from "@/model/preparacion/grafias";
import type { Oferta, Subcomision } from "@fiuba-reviews/parser-siu";
import {
  cambiaCatedras,
  planificarCatedras,
  type CatedraRegistrada
} from "@/model/aplicacion/catedras";
import {
  leFaltaNombre,
  unificarGrafias,
  type DocenteEmparejado,
  type DocenteRegistrado,
  type DocenteVinculado
} from "@/model/docentes";
import { logger } from "@/model/log";
import { normalizarNombre } from "@/model/nombres";
import {
  type AporteCarrera,
  type Cuatrimestre,
  type Deduccion,
  type OfertaMateria,
  type Resolucion,
  compararCuatrimestres,
  formatearCuatrimestre
} from "@/model/ofertas";
import { motivoApartada } from "./apartadas";
import { esDeCursada } from "./comisiones";
import { deducirCatedras, leerVersion, type DecisionesMateria } from "./deduccion";

const log = logger.child({ scope: "preparacion" });

// oxfmt-ignore
const CODIGOS_MATERIAS_EXCLUIDAS = new Set([
  "TA018", // Tesis de Ingeniería Industrial
  "TA019", // Trabajo Profesional de Ingeniería Industrial
  "TA052", // Tesis de Ingeniería Informática
  "TA053", // Trabajo Profesional de Ingeniería Informática
  "TA076", // Trabajo Profesional de Ingeniería Civil
  "TA122", // Trabajo Integrador Final de Ingeniería en Petróleo I
  "TA125", // Trabajo Integrador Final de Ingeniería en Petróleo II
  "TA170", // Trabajo Profesional de Ingeniería Química
  "TA207", // Trabajo Profesional de Ingeniería Mecánica
  "TA208", // Tesis de Ingeniería Mecánica
  "TC002"  // Legislación y Ejercicio Profesional
]);

/** Una oferta leída de un envío, con la carrera tal como está registrada en la base. */
export type OfertaRecibida = Oferta & { codigoCarrera: number };

type OfertaCuatrimestral = OfertaRecibida & { cuatrimestre: Cuatrimestre };

export type MateriasPorOferta = {
  carrera: string;
  cuatrimestre: Cuatrimestre;
  materias: number;
};

export type EstadisticasConsolidacion = {
  ofertasEnUso: MateriasPorOferta[];
  ofertasSinUso: MateriasPorOferta[];
  resoluciones: { resolucion: Resolucion; materias: number; catedras: number }[];
  materias: number;
  catedras: number;
  docentes: number;
  sinCatedras: MateriaConCodigo[];
};

export type MateriaDeducida = OfertaMateria & Deduccion & { decisiones: DecisionesMateria };

export type CatedraConNombres = {
  codigo: string;
  activa: boolean;
  docentes: { codigo: string; nombre: string; rol: string | null }[];
};

/** Los datos que dependen de la base se indexan por el código de la materia en la que se buscó. */
export type MateriaPreparada = MateriaDeducida & {
  catedrasRegistradas: Record<string, CatedraConNombres[]>;
  /** Uno por cada grafía publicada en cualquiera de los aportes, sin aplicar las decisiones. */
  docentes: Record<string, DocenteEmparejado[]>;
  ausentes: Record<string, DocenteVinculado[]>;
  ultimaActualizacion: Cuatrimestre | null;
  estaAlDia: boolean;
};

export type MateriaSoloNombres = MateriaConCodigo & { docentes: DocenteVinculado[] };

export type Preparacion = {
  estadisticas: {
    ofertasEnUso: number;
    sinMateriasEnUso: number;
    materias: number;
    catedras: number;
    docentes: number;
  };
  sincronizacionCodigos: SincronizacionCodigos;
  /** Las carreras de las ofertas que no tienen un plan vigente al que asociar materias nuevas. */
  carrerasSinPlan: string[];
  materias: MateriaPreparada[];
  soloNombres: MateriaSoloNombres[];
};

export function consolidarOfertas(
  ofertas: OfertaRecibida[],
  grafiasPorMateria: ReadonlyMap<string, DecisionGrafias[]> = new Map()
): {
  materias: MateriaDeducida[];
  ofertas: MateriasPorOferta[];
  estadisticas: EstadisticasConsolidacion;
} {
  const cuatrimestrales: OfertaCuatrimestral[] = [];
  for (const oferta of ofertas) {
    const datos = {
      carrera: oferta.carrera,
      cuatrimestre: formatearCuatrimestre(oferta.cuatrimestre),
      materias: oferta.materias.length,
      comisiones: oferta.materias.reduce((total, m) => total + m.comisiones.length, 0)
    };
    if (esCuatrimestral(oferta)) {
      log.debug(datos, "oferta parseada");
      cuatrimestrales.push(oferta);
    } else {
      log.debug(datos, "oferta descartada por ser de cursos de verano");
    }
  }

  const materias = unificarOfertas(cuatrimestrales).map((materia): MateriaDeducida => {
    const decisiones = { aportes: {}, grafias: grafiasPorMateria.get(materia.codigo) ?? [] };
    return { ...materia, decisiones, ...deducirCatedras(materia.aportes, decisiones) };
  });

  for (const materia of materias) {
    log.debug(
      {
        codigo: materia.codigo,
        nombre: materia.nombre,
        cuatrimestre: formatearCuatrimestre(materia.cuatrimestre),
        carreras: materia.carreras.length,
        comisiones: materia.comisiones.length,
        avisos: materia.avisos.length,
        catedras: materia.catedras.length,
        resolucion: materia.resolucion
      },
      "materia unificada"
    );
  }

  const aportes = contarMateriasPorOferta(cuatrimestrales, materias);
  const estadisticas = calcularEstadisticasConsolidacion(aportes, materias);
  if (log.isLevelEnabled("debug")) {
    const ofertasPorCuatrimestre = Object.fromEntries(
      Array.from(
        Map.groupBy(aportes, (oferta) => formatearCuatrimestre(oferta.cuatrimestre)),
        ([cuatrimestre, grupo]) => [
          cuatrimestre,
          {
            total: grupo.length,
            enUso: grupo
              .filter((o) => o.materias > 0)
              .map(({ carrera, materias }) => ({ carrera, materias })),
            sinMateriasEnUso: grupo.filter((o) => o.materias === 0).map((o) => o.carrera)
          }
        ]
      )
    );
    log.debug(
      {
        ofertasPorCuatrimestre,
        resoluciones: estadisticas.resoluciones,
        materiasSinCatedras: estadisticas.sinCatedras
      },
      "detalle de ofertas consolidadas"
    );
  }

  return { materias, ofertas: aportes, estadisticas };
}

function esCuatrimestral(oferta: OfertaRecibida): oferta is OfertaCuatrimestral {
  return oferta.cuatrimestre.numero !== "verano";
}

function unificarOfertas(ofertas: OfertaCuatrimestral[]): OfertaMateria[] {
  const materias = new Map<string, OfertaMateria>();

  for (const oferta of ofertas) {
    const { numero, anio } = oferta.cuatrimestre;
    const cuatrimestre = { numero, anio };

    for (const materia of oferta.materias) {
      if (CODIGOS_MATERIAS_EXCLUIDAS.has(materia.codigo)) {
        continue;
      }

      const actual = materias.get(materia.codigo);
      const orden = actual ? compararCuatrimestres(cuatrimestre, actual.cuatrimestre) : 1;

      if (orden < 0) {
        continue;
      }

      const unificada: OfertaMateria =
        actual && orden === 0
          ? actual
          : {
              codigo: materia.codigo,
              nombre: materia.nombre,
              cuatrimestre,
              carreras: [],
              codigosCarreras: [],
              aportes: []
            };

      materias.set(materia.codigo, unificada);
      agregarSinRepetir(unificada.carreras, oferta.carrera);
      agregarSinRepetir(unificada.codigosCarreras, oferta.codigoCarrera);

      const aporte = { carrera: oferta.carrera, comisiones: materia.comisiones };
      if (!unificada.aportes.some((a) => sonEquivalentes(a, aporte))) {
        unificada.aportes.push(aporte);
      }
    }
  }

  return [...materias.values()].toSorted((a, b) => a.codigo.localeCompare(b.codigo));
}

function sonEquivalentes(a: AporteCarrera, b: AporteCarrera) {
  return a.carrera === b.carrera && firmarAporte(a) === firmarAporte(b);
}

function firmarAporte({ carrera, comisiones }: AporteCarrera) {
  const firmar = ({ nombre, campoDocentes, docentes, clases }: Subcomision) =>
    JSON.stringify([
      nombre,
      campoDocentes,
      docentes.map((d) => `${normalizarNombre(d.nombre)} (${d.rol})`).toSorted(),
      clases.map((c) => `${c.dia} ${c.inicio} ${c.fin}`).toSorted()
    ]);
  return comisiones
    .filter(esDeCursada)
    .map((c) => leerVersion(carrera, c))
    .map((v) =>
      [firmar(v), ...v.subcomisiones.map(firmar).toSorted(), ...v.porDesignar.toSorted()].join("\n")
    )
    .toSorted()
    .join("\n\n");
}

function agregarSinRepetir<T>(lista: T[], valor: T) {
  if (!lista.includes(valor)) {
    lista.push(valor);
  }
}

export function materiasSoloNombres(
  ofertadas: MateriaConCodigo[],
  vinculados: { materia: MateriaConCodigo; docente: DocenteRegistrado }[]
): MateriaSoloNombres[] {
  const codigosOfertados = new Set(ofertadas.map((m) => m.codigo));
  const materias = new Map<string, MateriaSoloNombres>();
  for (const { materia, docente } of vinculados) {
    if (codigosOfertados.has(materia.codigo) || !leFaltaNombre(docente)) {
      continue;
    }
    const actual = materias.get(materia.codigo) ?? { ...materia, docentes: [] };
    actual.docentes.push(docente);
    materias.set(materia.codigo, actual);
  }
  return [...materias.values()].toSorted((a, b) => a.codigo.localeCompare(b.codigo));
}

export function estaAlDia(
  materia: MateriaDeducida,
  docentes: DocenteEmparejado[],
  ausentes: DocenteVinculado[],
  registrada: {
    ultimaActualizacion: Cuatrimestre | null;
    catedras: CatedraRegistrada[];
  }
): boolean {
  const { ultimaActualizacion } = registrada;
  if (
    !ultimaActualizacion ||
    compararCuatrimestres(ultimaActualizacion, materia.cuatrimestre) !== 0 ||
    motivoApartada(materia, ultimaActualizacion) ||
    materia.carrerasSinElegir.length ||
    materia.grafiasDudosas.some((g) => !g.decision) ||
    ausentes.length
  ) {
    return false;
  }
  const unificados = unificarGrafias(docentes, materia.comisiones, materia.decisiones.grafias);
  if (unificados.enConflicto.length) {
    return false;
  }
  const codigos = new Map<string, string>();
  for (const docente of unificados.docentes) {
    if (docente.estado === "nuevo" || leFaltaNombre(docente.docente)) {
      return false;
    }
    codigos.set(normalizarNombre(docente.nombreSiu), docente.docente.codigo);
  }
  return !cambiaCatedras(
    planificarCatedras(materia.catedras, codigos, registrada.catedras),
    registrada.catedras
  );
}

/**
 * Si una carrera tiene varios aportes, busca los que reproducen lo que ya está aplicado. Así una
 * elección hecha en una actualización anterior no se vuelve a pedir.
 */
export function reconocerAportesAplicados(
  materia: MateriaDeducida,
  esAplicada: (materia: MateriaDeducida) => boolean
): MateriaDeducida {
  for (const aportes of combinarAportes(materia)) {
    const decisiones = { ...materia.decisiones, aportes };
    const candidata = {
      ...materia,
      decisiones,
      ...deducirCatedras(materia.aportes, decisiones)
    };
    if (esAplicada(candidata)) {
      return candidata;
    }
  }
  return materia;
}

function combinarAportes({ aportes, carrerasSinElegir }: MateriaDeducida) {
  return carrerasSinElegir.reduce<Record<string, number>[]>(
    (combinaciones, carrera) => {
      const cantidad = aportes.filter((a) => a.carrera === carrera).length;
      return combinaciones.flatMap((c) =>
        Array.from({ length: cantidad }, (_, indice) => ({ ...c, [carrera]: indice }))
      );
    },
    carrerasSinElegir.length ? [{}] : []
  );
}

function contarMateriasPorOferta(
  ofertas: OfertaCuatrimestral[],
  materias: OfertaMateria[]
): MateriasPorOferta[] {
  const clave = ({ carrera, cuatrimestre }: { carrera: string; cuatrimestre: Cuatrimestre }) =>
    `${carrera}\n${cuatrimestre.anio}\n${cuatrimestre.numero}`;
  const aportes = new Map<string, MateriasPorOferta>();

  for (const {
    carrera,
    cuatrimestre: { numero, anio }
  } of ofertas) {
    const leida = { carrera, cuatrimestre: { numero, anio } };
    if (!aportes.has(clave(leida))) {
      aportes.set(clave(leida), { ...leida, materias: 0 });
    }
  }
  for (const materia of materias) {
    for (const carrera of materia.carreras) {
      const aporte = aportes.get(clave({ carrera, cuatrimestre: materia.cuatrimestre }));
      if (aporte) {
        aporte.materias++;
      }
    }
  }

  return [...aportes.values()];
}

function calcularEstadisticasConsolidacion(
  ofertas: MateriasPorOferta[],
  materias: MateriaDeducida[]
): EstadisticasConsolidacion {
  return {
    ofertasEnUso: ofertas.filter((o) => o.materias > 0),
    ofertasSinUso: ofertas.filter((o) => o.materias === 0),
    resoluciones: Array.from(
      Map.groupBy(materias, (materia) => materia.resolucion),
      ([resolucion, grupo]) => ({
        resolucion,
        materias: grupo.length,
        catedras: grupo.reduce((total, materia) => total + materia.catedras.length, 0)
      })
    ),
    materias: materias.length,
    catedras: materias.reduce((total, m) => total + m.catedras.length, 0),
    docentes: new Set(
      materias.flatMap((m) =>
        m.catedras.flatMap((c) => c.docentes.map((d) => normalizarNombre(d.nombre)))
      )
    ).size,
    sinCatedras: materias
      .filter((m) => m.catedras.length === 0)
      .map(({ codigo, nombre }) => ({ codigo, nombre }))
  };
}
