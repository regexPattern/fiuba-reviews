import "server-only";
import type { ResumenPreparacion } from "@/model/preparacion/preparacion";
import type { getOfertasRecibidas } from "@/server/db/queries/ofertas";
import { normalizarNombre } from "@/model/nombres";
import {
  type Cuatrimestre,
  agruparCatedras,
  contarMateriasPorOferta,
  determinarResolucion,
  formatearCuatrimestre,
  unificarOfertas,
  type MateriaOfertada
} from "@/model/ofertas";
import { parsearOfertas } from "@fiuba-reviews/parser-siu";
import { logger } from "./logger";

const log = logger.child({ scope: "ofertas" });

/**
 * Devuelve la oferta más reciente de cada materia con sus comisiones agrupadas en cátedras y un
 * resumen de lo leído.
 */
export async function leerOfertas(
  getRecibidas: () => ReturnType<typeof getOfertasRecibidas>
): Promise<{ materias: MateriaOfertada[]; resumen: ResumenPreparacion }> {
  const recibidas = await getRecibidas();
  log.info({ ofertas: recibidas.length }, "Ofertas recibidas encontradas.");

  const ofertas: ReturnType<typeof parsearOfertas> = [];
  const sinPeriodos: { carrera: string; cuatrimestre: string }[] = [];
  for (const { carrera, cuatrimestre, contenido } of recibidas) {
    const parseadas = parsearOfertas(contenido);
    const recibida = { carrera, cuatrimestre: formatearCuatrimestre(cuatrimestre) };

    if (parseadas.length === 0) {
      sinPeriodos.push(recibida);
      log.warn(recibida, "La oferta no tiene ningún período reconocible.");
    }
    for (const oferta of parseadas) {
      const periodo = formatearCuatrimestre(oferta.cuatrimestre);
      const materias = oferta.materias.length;
      const comisiones = oferta.materias.reduce((total, m) => total + m.comisiones.length, 0);
      const esVerano = oferta.cuatrimestre.numero === "verano";
      log.info(
        { ...recibida, periodo, materias, comisiones },
        esVerano ? "Oferta parseada. Se descarta por ser de cursos de verano." : "Oferta parseada."
      );
    }

    ofertas.push(...parseadas);
  }

  const leidas: { carrera: string; cuatrimestre: Cuatrimestre }[] = ofertas.flatMap(
    ({ carrera, cuatrimestre: { numero, anio } }) =>
      numero === "verano" ? [] : [{ carrera, cuatrimestre: { numero, anio } }]
  );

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

  const sinCatedras = materias.filter((m) => m.catedras.length === 0);
  if (sinCatedras.length > 0) {
    log.warn(
      { materias: sinCatedras.map((m) => m.codigo) },
      "Hay materias sin comisiones de cursada con docentes."
    );
  }

  const aportes = contarMateriasPorOferta(leidas, materias).map((aporte) => ({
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
    sinCatedras: sinCatedras.map(({ codigo, nombre }) => ({ codigo, nombre }))
  };
  log.info(
    {
      ofertas: resumen.ofertas.length,
      tapadas: resumen.tapadas.length,
      materias: materias.length,
      catedras: resumen.catedras,
      docentes: resumen.docentes
    },
    "Ofertas leídas."
  );

  return { materias, resumen };
}
