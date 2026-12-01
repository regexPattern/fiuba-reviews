import "server-only";
import type { InformarPaso } from "@/lib/preparacion";
import type { getOfertasRecibidas } from "@/server/db/queries/ofertas";
import { setImmediate } from "node:timers/promises";
import {
  type Cuatrimestre,
  agruparCatedras,
  determinarResolucion,
  formatearCuatrimestre,
  unificarOfertas,
  type MateriaOfertada
} from "@/lib/ofertas";
import { logger } from "@/server/logger";
import { parsearOfertas } from "@fiuba-reviews/parser-siu";

const log = logger.child({ scope: "ofertas" });

/**
 * Devuelve la oferta más reciente de cada materia con sus comisiones agrupadas en cátedras, y los
 * períodos que se leyeron de cada oferta recibida. `informar` recibe una descripción de cada paso
 * para mostrarla mientras se espera.
 */
export async function leerOfertas(
  getRecibidas: () => ReturnType<typeof getOfertasRecibidas>,
  informar: InformarPaso = () => {}
): Promise<{
  materias: MateriaOfertada[];
  /** Períodos leídos de cada oferta recibida, sin los cursos de verano. */
  leidas: { carrera: string; cuatrimestre: Cuatrimestre }[];
}> {
  informar({ etapa: "lectura", estado: "en-curso", mensaje: "Buscando ofertas recibidas…" });
  const recibidas = await getRecibidas();
  informar({
    etapa: "lectura",
    estado: "completo",
    mensaje:
      recibidas.length === 1 ? "1 oferta encontrada." : `${recibidas.length} ofertas encontradas.`,
    ofertas: recibidas.map(({ carrera, cuatrimestre }) => ({
      carrera,
      cuatrimestre: formatearCuatrimestre(cuatrimestre)
    }))
  });
  log.info({ ofertas: recibidas.length }, "Leyendo las ofertas recibidas.");

  const ofertas: ReturnType<typeof parsearOfertas> = [];
  const ofertasParseadas: { carrera: string; materias: number; comisiones: number }[] = [];
  const periodosDeVerano: string[] = [];
  const sinPeriodos: string[] = [];
  informar({
    etapa: "parseo",
    estado: "en-curso",
    mensaje: "Extrayendo materias y comisiones de las ofertas…"
  });
  for (const { carrera, cuatrimestre, contenido } of recibidas) {
    // El parser es síncrono; se cede el turno para que el stream pueda despachar el progreso.
    await setImmediate();
    const parseadas = parsearOfertas(contenido);
    const totales = { carrera, materias: 0, comisiones: 0 };
    const recibida = { carrera, cuatrimestre: formatearCuatrimestre(cuatrimestre) };

    if (parseadas.length === 0) {
      sinPeriodos.push(`${carrera} · ${recibida.cuatrimestre}`);
      log.warn(recibida, "La oferta no tiene ningún período reconocible.");
    }
    for (const oferta of parseadas) {
      const periodo = formatearCuatrimestre(oferta.cuatrimestre);
      const materias = oferta.materias.length;
      const comisiones = oferta.materias.reduce((total, m) => total + m.comisiones.length, 0);
      totales.materias += materias;
      totales.comisiones += comisiones;
      const esVerano = oferta.cuatrimestre.numero === "verano";
      if (esVerano) periodosDeVerano.push(`${carrera} · ${periodo}`);
      log.info(
        { ...recibida, periodo, materias, comisiones },
        esVerano ? "Oferta parseada. Se descarta por ser de cursos de verano." : "Oferta parseada."
      );
    }

    if (parseadas.length) ofertasParseadas.push(totales);
    ofertas.push(...parseadas);
  }

  const leidas = ofertas.flatMap(({ carrera, cuatrimestre: { numero, anio } }) =>
    numero === "verano" ? [] : [{ carrera, cuatrimestre: { numero, anio } }]
  );

  const veranos = periodosDeVerano.length;
  const tituloVerano =
    veranos === 1 ? "1 período de verano descartado" : `${veranos} períodos de verano descartados`;
  const reconocidas = ofertasParseadas.length;
  const cantidadOfertas =
    reconocidas === recibidas.length ? `${reconocidas}` : `${reconocidas} de ${recibidas.length}`;
  const materiasExtraidas = ofertasParseadas.reduce((total, oferta) => total + oferta.materias, 0);
  const comisionesExtraidas = ofertasParseadas.reduce(
    (total, oferta) => total + oferta.comisiones,
    0
  );
  informar({
    etapa: "parseo",
    estado: "completo",
    mensaje: `${materiasExtraidas} ${materiasExtraidas === 1 ? "materia" : "materias"} y ${comisionesExtraidas} ${comisionesExtraidas === 1 ? "comisión" : "comisiones"} extraídas de ${cantidadOfertas} ${recibidas.length === 1 ? "oferta" : "ofertas"}.`,
    ofertas: ofertasParseadas,
    desglose: [
      { titulo: tituloVerano, items: periodosDeVerano },
      { titulo: "Ofertas sin períodos reconocibles", items: sinPeriodos }
    ]
  });
  informar({
    etapa: "unificacion",
    estado: "en-curso",
    mensaje: "Unificando materias y agrupando cátedras…"
  });
  await setImmediate();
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
      "Materia unificada."
    );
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
  const catedras = materias.reduce((total, m) => total + m.catedras.length, 0);
  informar({
    etapa: "unificacion",
    estado: "completo",
    mensaje: `${materias.length === 1 ? "1 materia unificada" : `${materias.length} materias unificadas`} y ${catedras === 1 ? "1 cátedra agrupada" : `${catedras} cátedras agrupadas`}.`,
    estrategias: Array.from(
      Map.groupBy(materias, (materia) => materia.resolucion),
      ([resolucion, grupo]) => ({
        resolucion,
        materias: grupo.length,
        catedras: grupo.reduce((total, materia) => total + materia.catedras.length, 0)
      })
    )
  });
  log.info(
    {
      materias: materias.length,
      catedras,
      porCuatrimestre
    },
    "Ofertas unificadas."
  );

  return { materias, leidas };
}
