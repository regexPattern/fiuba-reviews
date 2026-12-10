import type { MateriaConCodigo, ResumenCodigos } from "@/model/codigos";
import type { DocenteEmparejado } from "@/model/docentes";
import type { Oferta } from "@fiuba-reviews/parser-siu";
import { logger } from "@/model/log";
import { normalizarNombre } from "@/model/nombres";
import {
  type MateriaListada,
  type MateriaOfertada,
  type Resolucion,
  formatearCuatrimestre
} from "@/model/ofertas";
import {
  type AporteOferta,
  type OfertaCuatrimestral,
  agruparCatedras,
  contarMateriasPorOferta,
  determinarResolucion,
  esCuatrimestral,
  unificarOfertas
} from "./unificacion";

const log = logger.child({ scope: "preparacion" });

export type ResumenMaterias = {
  estrategias: { resolucion: Resolucion; materias: number; catedras: number }[];
  catedras: number;
  docentes: number;
  sinCatedras: MateriaConCodigo[];
};

export function consolidarOfertas(ofertas: Oferta[]): {
  materias: MateriaOfertada[];
  ofertas: AporteOferta[];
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

  return { materias, ofertas: contarMateriasPorOferta(cuatrimestrales, materias) };
}

export function resumirMaterias(materias: MateriaListada[]): ResumenMaterias {
  return {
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
}

export type MateriaPreparada = MateriaListada & {
  docentes: Record<string, DocenteEmparejado[]>;
};

export type Preparacion = {
  ofertas: AporteOferta[];
  codigos: ResumenCodigos;
  materias: MateriaPreparada[];
};
