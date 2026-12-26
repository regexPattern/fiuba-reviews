import type { MateriaConCodigo, SincronizacionCodigos } from "@/model/codigos";
import type { Comision, Docente, Oferta } from "@fiuba-reviews/parser-siu";
import {
  cambiaCatedras,
  planificarCatedras,
  type CatedraRegistrada
} from "@/model/aplicacion/catedras";
import {
  leFaltaNombre,
  type DocenteEmparejado,
  type DocenteRegistrado,
  type DocenteVinculado
} from "@/model/docentes";
import { logger } from "@/model/log";
import { normalizarNombre } from "@/model/nombres";
import {
  type Catedra,
  type ComisionOfertada,
  type Cuatrimestre,
  type MateriaListada,
  type MateriaOfertada,
  type OfertaMateria,
  type Resolucion,
  compararCuatrimestres,
  firmaCatedra,
  formatearCuatrimestre
} from "@/model/ofertas";
import { mapearRol, prioridadRol } from "@/model/roles";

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

type OfertaCuatrimestral = Oferta & { cuatrimestre: Cuatrimestre };

export type AporteOferta = {
  carrera: string;
  cuatrimestre: Cuatrimestre;
  materias: number;
};

export type EstadisticasConsolidacion = {
  ofertasEnUso: AporteOferta[];
  ofertasSinUso: AporteOferta[];
  resoluciones: { resolucion: Resolucion; materias: number; catedras: number }[];
  materias: number;
  catedras: number;
  docentes: number;
  sinCatedras: MateriaConCodigo[];
};

export type MateriaPreparada = MateriaListada & {
  firmasCatedras: Record<string, string[]>;
  docentes: Record<string, DocenteEmparejado[]>;
  ausentes: Record<string, DocenteVinculado[]>;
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
  materias: MateriaPreparada[];
  soloNombres: MateriaSoloNombres[];
};

export function consolidarOfertas(ofertas: Oferta[]): {
  materias: MateriaOfertada[];
  ofertas: AporteOferta[];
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

  const materias = unificarOfertas(cuatrimestrales).map((materia) => ({
    ...materia,
    catedras: agruparCatedras(materia.comisiones),
    resolucion: determinarResolucion(materia)
  }));

  for (const materia of materias) {
    log.debug(
      {
        codigo: materia.codigo,
        nombre: materia.nombre,
        cuatrimestre: formatearCuatrimestre(materia.cuatrimestre),
        carreras: materia.carreras.length,
        comisiones: materia.comisiones.length,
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

function esCuatrimestral(oferta: Oferta): oferta is OfertaCuatrimestral {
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
              comisiones: []
            };

      materias.set(materia.codigo, unificada);
      agregarSinRepetir(unificada.carreras, oferta.carrera);

      for (const comision of materia.comisiones.map(unificarSubcomisiones)) {
        unificada.comisiones.push({ ...quitarCoordinadores(comision), carrera: oferta.carrera });
      }
    }
  }

  return [...materias.values()].toSorted((a, b) => a.codigo.localeCompare(b.codigo));
}

function agregarSinRepetir(lista: string[], valor: string) {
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
  { cuatrimestre, catedras }: Pick<MateriaListada, "cuatrimestre" | "catedras">,
  docentes: DocenteEmparejado[],
  ausentes: DocenteVinculado[],
  registrada: {
    ultimaActualizacion: { numero: number; anio: number } | undefined;
    catedras: CatedraRegistrada[];
  }
): boolean {
  const { ultimaActualizacion } = registrada;
  if (
    ultimaActualizacion?.anio !== cuatrimestre.anio ||
    ultimaActualizacion.numero !== cuatrimestre.numero ||
    ausentes.length
  ) {
    return false;
  }
  const codigos = new Map<string, string>();
  for (const docente of docentes) {
    if (docente.estado === "nuevo" || leFaltaNombre(docente.docente)) {
      return false;
    }
    codigos.set(normalizarNombre(docente.nombreSiu), docente.docente.codigo);
  }
  return !cambiaCatedras(
    planificarCatedras(catedras, codigos, registrada.catedras),
    registrada.catedras
  );
}

function unificarSubcomisiones(comision: Comision): Comision {
  return {
    nombre: comision.nombre,
    docentes: [...comision.docentes, ...comision.subcomisiones.flatMap((s) => s.docentes)],
    clases: [...comision.clases, ...comision.subcomisiones.flatMap((s) => s.clases)],
    subcomisiones: []
  };
}

function quitarCoordinadores(comision: Comision): Comision {
  const docentes = comision.docentes.filter((d) => !esCoordinador(d));
  return docentes.length === comision.docentes.length ? comision : { ...comision, docentes };
}

function esCoordinador(docente: Docente) {
  return /^coordinador/i.test(docente.rol ?? "");
}

function tieneMejorRol(candidato: Docente, actual: Docente) {
  const prioridadCandidato = prioridadRol(mapearRol(candidato.rol));
  const prioridadActual = prioridadRol(mapearRol(actual.rol));
  if (prioridadCandidato !== prioridadActual) {
    return prioridadCandidato < prioridadActual;
  }
  return actual.rol === null && candidato.rol !== null;
}

function combinarDocentes(base: Docente[], entrantes: Docente[]): Docente[] {
  const porNombre = new Map<string, Docente>();
  for (const docente of [...base, ...entrantes]) {
    const clave = normalizarNombre(docente.nombre);
    const actual = porNombre.get(clave);
    if (!actual) {
      porNombre.set(clave, docente);
    } else if (tieneMejorRol(docente, actual)) {
      porNombre.set(clave, { nombre: actual.nombre, rol: docente.rol });
    }
  }
  return [...porNombre.values()];
}

function agruparCatedras(comisiones: ComisionOfertada[]): Catedra[] {
  const catedras = new Map<string, Catedra>();

  for (const comision of comisiones) {
    if (!formaCatedra(comision)) {
      continue;
    }

    const docentes = combinarDocentes([], comision.docentes);
    const firma = firmarDocentes(docentes);
    const catedra = catedras.get(firma);

    if (catedra) {
      catedra.docentes = combinarDocentes(catedra.docentes, docentes);
      agregarSinRepetir(catedra.comisiones, comision.nombre);
      agregarSinRepetir(catedra.carreras, comision.carrera);
    } else {
      catedras.set(firma, {
        docentes,
        comisiones: [comision.nombre],
        carreras: [comision.carrera]
      });
    }
  }

  return [...catedras.values()];
}

function formaCatedra(comision: Comision) {
  return esComisionDeCursada(comision) && comision.docentes.length > 0;
}

function esComisionDeCursada(comision: Comision) {
  return !/condicional/i.test(comision.nombre);
}

function firmarDocentes(docentes: Docente[]) {
  return firmaCatedra(docentes.map((d) => normalizarNombre(d.nombre)));
}

function determinarResolucion(materia: OfertaMateria): Resolucion {
  if (materia.carreras.length === 1) {
    return "unica";
  }

  const comisiones = materia.comisiones.filter(formaCatedra);
  const firmasPorNombre = new Map<string, string>();

  for (const comision of comisiones) {
    const firma = firmarDocentes(comision.docentes);
    const anterior = firmasPorNombre.get(comision.nombre);

    if (anterior !== undefined && anterior !== firma) {
      return "conflicto";
    }
    firmasPorNombre.set(comision.nombre, firma);
  }

  const catedrasPorCarrera = materia.carreras.map((carrera) =>
    [
      ...new Set(
        comisiones.filter((c) => c.carrera === carrera).map((c) => firmarDocentes(c.docentes))
      )
    ]
      .toSorted()
      .join("\n\n")
  );

  return new Set(catedrasPorCarrera).size === 1 ? "iguales" : "union";
}

function contarMateriasPorOferta(
  ofertas: OfertaCuatrimestral[],
  materias: OfertaMateria[]
): AporteOferta[] {
  const clave = ({ carrera, cuatrimestre }: { carrera: string; cuatrimestre: Cuatrimestre }) =>
    `${carrera}\n${cuatrimestre.anio}\n${cuatrimestre.numero}`;
  const aportes = new Map<string, AporteOferta>();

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
  ofertas: AporteOferta[],
  materias: MateriaListada[]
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
