import "server-only";
import {
  agruparCatedras,
  formatearCuatrimestre,
  unificarOfertas,
  type MateriaOfertada
} from "@/lib/ofertas";
import { getOfertasRecibidas } from "@/server/db/queries/ofertas";
import { logger } from "@/server/logger";
import { parsearOfertas } from "@fiuba-reviews/parser-siu";

const log = logger.child({ scope: "ofertas" });

/**
 * Devuelve la oferta más reciente de cada materia con sus comisiones agrupadas en cátedras.
 * `informar` recibe una descripción de cada paso para mostrarla mientras se espera.
 */
export async function leerOfertas(
  informar: (mensaje: string) => void = () => {}
): Promise<MateriaOfertada[]> {
  informar("Leyendo las ofertas recibidas…");
  const recibidas = await getOfertasRecibidas();
  log.info({ ofertas: recibidas.length }, "Leyendo las ofertas recibidas.");

  const ofertas = recibidas.flatMap(({ carrera, cuatrimestre, contenido }) => {
    const parseadas = parsearOfertas(contenido);
    const recibida = { carrera, cuatrimestre: formatearCuatrimestre(cuatrimestre) };
    informar(`Parseando la oferta de ${carrera} (${recibida.cuatrimestre})…`);

    if (parseadas.length === 0) {
      log.warn(recibida, "La oferta no tiene ningún período reconocible.");
    }
    for (const oferta of parseadas) {
      log.info(
        {
          ...recibida,
          periodo: formatearCuatrimestre(oferta.cuatrimestre),
          materias: oferta.materias.length,
          comisiones: oferta.materias.reduce((total, m) => total + m.comisiones.length, 0)
        },
        oferta.cuatrimestre.numero === "verano"
          ? "Oferta parseada. Se descarta por ser de cursos de verano."
          : "Oferta parseada."
      );
    }

    return parseadas;
  });

  informar("Unificando las ofertas y agrupando las comisiones en cátedras…");
  const materias = unificarOfertas(ofertas).map((materia) => ({
    ...materia,
    catedras: agruparCatedras(materia.comisiones)
  }));

  for (const materia of materias) {
    const campos = { codigo: materia.codigo, nombre: materia.nombre };
    log.debug(
      {
        ...campos,
        cuatrimestre: formatearCuatrimestre(materia.cuatrimestre),
        carreras: materia.carreras.length,
        comisiones: materia.comisiones.length,
        catedras: materia.catedras.length
      },
      "Materia unificada."
    );
    if (materia.conflictos.length > 0) {
      log.warn(
        { ...campos, comisiones: materia.conflictos },
        "Hay comisiones con docentes distintos según la carrera. Se usa la versión con más docentes."
      );
    }
  }

  const sinCatedras = materias.filter((m) => m.catedras.length === 0).map((m) => m.codigo);
  if (sinCatedras.length > 0) {
    log.warn({ materias: sinCatedras }, "Hay materias sin comisiones de cursada con docentes.");
  }

  const porCuatrimestre = Object.fromEntries(
    Array.from(
      Map.groupBy(materias, (m) => formatearCuatrimestre(m.cuatrimestre)),
      ([cuatrimestre, grupo]) => [cuatrimestre, grupo.length]
    )
  );
  log.info(
    {
      materias: materias.length,
      catedras: materias.reduce((total, m) => total + m.catedras.length, 0),
      porCuatrimestre
    },
    "Ofertas unificadas."
  );

  return materias;
}
