"use server";

import { sincronizarCodigos, type MateriaConCodigo } from "@/model/codigos";
import { formatearCuatrimestre } from "@/model/ofertas";
import { emparejarMaterias } from "@/model/preparacion/emparejamiento";
import { calcularEstadisticasConsolidacion } from "@/model/preparacion/estadisticas";
import { type Preparacion, consolidarOfertas } from "@/model/preparacion/preparacion";
import {
  getColegasDocentes,
  getComentariosDocentes,
  getDocentesRegistrados,
  getRecibidoDesdeVinculo
} from "@/server/db/queries/docentes";
import {
  cambiarCodigoMateria,
  getMateriasRegistradas,
  refrescarVistas
} from "@/server/db/queries/materias";
import { getOfertasRecibidas } from "@/server/db/queries/ofertas";
import { parsearOfertas } from "@fiuba-reviews/parser-siu";
import { db, type Transaccion } from "./db";
import { logger } from "./logger";

const log = logger.child({ scope: "preparacion" });

export async function preparar() {
  try {
    return { ok: true, preparacion: await prepararOfertas() } as const;
  } catch (err) {
    log.error({ err }, "no se pudieron preparar las ofertas");
    return {
      ok: false,
      error: "no se pudieron preparar las ofertas (mirá los logs para obtener más detalles)"
    } as const;
  }
}

async function prepararOfertas(): Promise<Preparacion> {
  const inicio = performance.now();

  log.info("preparando las ofertas");

  const { materias, ofertas, sincronizacionCodigos } = await db.transaction(
    async (tx) => {
      const recibidas = await getOfertasRecibidas(tx);

      log.info({ ofertas: recibidas.length }, "ofertas recibidas encontradas");

      // Con flatMap se descartan las ofertas sin períodos, que se parsean a una lista vacía.
      const consolidadas = consolidarOfertas(recibidas.flatMap(parsearRecibida));

      return {
        ...consolidadas,
        sincronizacionCodigos: await sincronizarCodigosOfertados(consolidadas.materias, tx)
      };
    },
    { isolationLevel: "serializable" }
  );

  const estadisticasConsolidacion = calcularEstadisticasConsolidacion({ ofertas, materias });
  if (estadisticasConsolidacion.sinCatedras.length > 0) {
    log.warn(
      { materias: estadisticasConsolidacion.sinCatedras.map((m) => m.codigo) },
      "hay materias sin comisiones de cursada con docentes"
    );
  }

  log.info(
    {
      ofertas: estadisticasConsolidacion.ofertasEnUso.length,
      sinMateriasEnUso: estadisticasConsolidacion.ofertasSinUso.length,
      materias: materias.length,
      catedras: estadisticasConsolidacion.catedras,
      docentes: estadisticasConsolidacion.docentes
    },
    "ofertas leídas"
  );

  for (const cambio of sincronizacionCodigos.aplicados) {
    log.info(cambio, "código de materia cambiado");
  }

  for (const fallido of sincronizacionCodigos.fallidos) {
    log.error(fallido, "no se pudo cambiar el código de la materia");
  }

  if (sincronizacionCodigos.ambiguos.length > 0) {
    log.warn(
      { materias: sincronizacionCodigos.ambiguos },
      "hay materias de la oferta que coinciden con más de una materia no identificada"
    );
  }

  if (sincronizacionCodigos.sinRegistrar.length > 0) {
    log.warn(
      { materias: sincronizacionCodigos.sinRegistrar.map((m) => m.codigo) },
      "hay materias de la oferta que no están en la base"
    );
  }

  const preparadas = await emparejarMaterias(materias, sincronizacionCodigos, {
    getDocentesRegistrados,
    getColegasDocentes,
    getComentariosDocentes,
    getRecibidoDesdeVinculo
  });

  log.info(
    {
      codigosSincronizados: sincronizacionCodigos.aplicados.length,
      sinRegistrar: sincronizacionCodigos.sinRegistrar.length,
      conflictos: sincronizacionCodigos.ambiguos.length + sincronizacionCodigos.fallidos.length,
      noIdentificadasSinOferta: sincronizacionCodigos.pendientes.length,
      duracionMs: Math.round(performance.now() - inicio)
    },
    "ofertas preparadas"
  );

  return { ofertas, sincronizacionCodigos, materias: preparadas };
}

function parsearRecibida({
  carrera,
  cuatrimestre,
  contenido
}: Awaited<ReturnType<typeof getOfertasRecibidas>>[number]) {
  const ofertas = parsearOfertas(contenido);
  if (ofertas.length === 0) {
    log.warn(
      { carrera, cuatrimestre: formatearCuatrimestre(cuatrimestre) },
      "la oferta recibida no tiene ningún período reconocible"
    );
  }
  return ofertas;
}

function sincronizarCodigosOfertados(materias: MateriaConCodigo[], tx: Transaccion) {
  return sincronizarCodigos(materias, {
    getMateriasRegistradas: () => getMateriasRegistradas(tx),
    cambiarCodigo: (cambio) => {
      return tx.transaction((savepoint) => cambiarCodigoMateria(cambio, savepoint));
    },
    refrescarVistas: () => refrescarVistas(tx)
  });
}
