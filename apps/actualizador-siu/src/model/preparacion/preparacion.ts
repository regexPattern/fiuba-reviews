import type { SincronizacionCodigos } from "@/model/codigos";
import type { DocenteEmparejado } from "@/model/docentes";
import type { Oferta } from "@fiuba-reviews/parser-siu";
import { logger } from "@/model/log";
import { type MateriaListada, type MateriaOfertada, formatearCuatrimestre } from "@/model/ofertas";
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

export type MateriaPreparada = MateriaListada & {
  docentes: Record<string, DocenteEmparejado[]>;
};

export type Preparacion = {
  ofertas: AporteOferta[];
  sincronizacionCodigos: SincronizacionCodigos;
  materias: MateriaPreparada[];
};
