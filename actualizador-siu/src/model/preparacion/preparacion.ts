import type { MateriaConCodigo, ResumenCodigos } from "@/model/codigos";
import type { DocenteEmparejado } from "@/model/docentes";
import { logger } from "@/model/log";
import { normalizarNombre } from "@/model/nombres";
import {
  type MateriaListada,
  type MateriaOfertada,
  type Resolucion,
  formatearCuatrimestre
} from "@/model/ofertas";
import { parsearOfertas } from "@fiuba-reviews/parser-siu";
import {
  type OfertaCuatrimestral,
  agruparCatedras,
  contarMateriasPorOferta,
  determinarResolucion,
  esCuatrimestral,
  unificarOfertas
} from "./unificacion";

const log = logger.child({ scope: "preparacion" });

/** Oferta tal como la mandó un usuario desde el SIU, sin parsear. */
export type OfertaRecibida = {
  carrera: string;
  cuatrimestre: { numero: number; anio: number };
  contenido: string;
};

type OfertaLeida = { carrera: string; cuatrimestre: string };

/** Totales con los que se termina trabajando después de leer las ofertas. */
export type ResumenPreparacion = {
  /** Ofertas que aportan alguna materia, con cuántas. */
  ofertas: (OfertaLeida & { materias: number })[];
  /** Ofertas que no aportan ninguna materia porque otras más nuevas las cubren. */
  tapadas: OfertaLeida[];
  sinPeriodos: OfertaLeida[];
  estrategias: { resolucion: Resolucion; materias: number; catedras: number }[];
  catedras: number;
  docentes: number;
  sinCatedras: MateriaConCodigo[];
};

/**
 * Devuelve la oferta más reciente de cada materia, con sus cátedras y cómo se resolvió, junto con
 * el resumen de qué se usó de cada oferta recibida.
 */
export function consolidarOfertas(recibidas: OfertaRecibida[]): {
  materias: MateriaOfertada[];
  resumen: ResumenPreparacion;
} {
  const ofertas: OfertaCuatrimestral[] = [];
  const sinPeriodos: OfertaLeida[] = [];

  for (const { carrera, cuatrimestre, contenido } of recibidas) {
    const parseadas = parsearOfertas(contenido);
    const recibida = { carrera, cuatrimestre: formatearCuatrimestre(cuatrimestre) };

    if (parseadas.length === 0) {
      sinPeriodos.push(recibida);
      log.debug(recibida, "la oferta no tiene ningún período reconocible");
    }

    for (const oferta of parseadas) {
      const periodo = formatearCuatrimestre(oferta.cuatrimestre);
      const materias = oferta.materias.length;
      const comisiones = oferta.materias.reduce((total, m) => total + m.comisiones.length, 0);
      const datos = { ...recibida, periodo, materias, comisiones };

      if (esCuatrimestral(oferta)) {
        log.debug(datos, "oferta parseada");
        ofertas.push(oferta);
      } else {
        log.debug(datos, "oferta descartada por ser de cursos de verano");
      }
    }
  }

  const materias = unificarOfertas(ofertas).map((materia) => ({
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

  const aportes = contarMateriasPorOferta(ofertas, materias).map((aporte) => ({
    ...aporte,
    cuatrimestre: formatearCuatrimestre(aporte.cuatrimestre)
  }));
  const resumen: ResumenPreparacion = {
    ofertas: aportes.filter((a) => a.materias > 0),
    tapadas: aportes
      .filter((a) => a.materias === 0)
      .map(({ carrera, cuatrimestre }) => ({ carrera, cuatrimestre })),
    sinPeriodos,
    estrategias: Array.from(
      Map.groupBy(materias, (materia) => materia.resolucion),
      ([resolucion, grupo]) => ({
        resolucion,
        materias: grupo.length,
        catedras: grupo.reduce((total, materia) => total + materia.catedras.length, 0)
      })
    ),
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

  return { materias, resumen };
}

/**
 * Materia de la oferta con sus docentes emparejados, por código con el que se la busca en la base:
 * el propio y, si está sin registrar, el de cada no identificada con la que se la puede vincular.
 */
export type MateriaPreparada = MateriaListada & {
  docentes: Record<string, DocenteEmparejado[]>;
};

export type Preparacion = {
  resumen: ResumenPreparacion;
  codigos: ResumenCodigos;
  materias: MateriaPreparada[];
};
