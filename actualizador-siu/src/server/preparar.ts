"use server";

import {
  sincronizarCodigos,
  type MateriaConCodigo,
  type SincronizacionCodigos
} from "@/model/codigos";
import { emparejarDocentes } from "@/model/docentes";
import { type MateriaOfertada, formatearCuatrimestre } from "@/model/ofertas";
import { calcularEstadisticasConsolidacion } from "@/model/preparacion/estadisticas";
import {
  type MateriaPreparada,
  type Preparacion,
  consolidarOfertas
} from "@/model/preparacion/preparacion";
import { resumirMenciones } from "@/model/revision/contexto";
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

  const preparadas = await emparejarMaterias(materias, sincronizacionCodigos);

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
      // Un cambio que falla aborta toda la transacción en Postgres; el savepoint
      // lo aísla para que se registre como fallido y se sigan aplicando los demás.
      return tx.transaction((savepoint) => cambiarCodigoMateria(cambio, savepoint));
    },
    refrescarVistas: () => refrescarVistas(tx)
  });
}

async function emparejarMaterias(
  materias: MateriaOfertada[],
  sincronizacionCodigos: SincronizacionCodigos
): Promise<MateriaPreparada[]> {
  const sinRegistrar = new Set(sincronizacionCodigos.sinRegistrar.map((m) => m.codigo));
  const noIdentificadas = sincronizacionCodigos.pendientes.map((m) => m.codigo);
  const buscados = (codigo: string) =>
    sinRegistrar.has(codigo) ? [codigo, ...noIdentificadas] : [codigo];
  const registrados = await getDocentesRegistrados([
    ...new Set(materias.flatMap((m) => buscados(m.codigo)))
  ]);

  const colegas = await getColegasDocentes([
    ...new Set([...registrados.values()].flat().map((d) => d.codigo))
  ]);
  const emparejadas = materias.map((materia) => {
    const { codigo, nombre, cuatrimestre, carreras, catedras, resolucion } = materia;
    const docentesSiu = catedras.flatMap((c) => c.docentes);
    return {
      codigo,
      nombre,
      cuatrimestre,
      carreras,
      catedras,
      resolucion,
      docentes: Object.fromEntries(
        buscados(materia.codigo).map((codigo) => [
          codigo,
          emparejarDocentes(codigo, docentesSiu, registrados.get(codigo) ?? [], catedras, colegas)
        ])
      )
    };
  });

  const candidatos = [
    ...new Set(
      emparejadas.flatMap((m) =>
        Object.values(m.docentes).flatMap((docentes) =>
          docentes.flatMap((d) => (d.estado === "nuevo" ? d.candidatos.map((c) => c.codigo) : []))
        )
      )
    )
  ];
  const anteriores = [
    ...new Set(
      emparejadas.flatMap((m) =>
        Object.values(m.docentes).flatMap((docentes) =>
          docentes.flatMap((d) => (d.estado === "nuevo" && d.anterior ? [d.anterior.codigo] : []))
        )
      )
    )
  ];
  const [comentarios, recibidos] = await Promise.all([
    getComentariosDocentes(candidatos),
    getRecibidoDesdeVinculo(anteriores)
  ]);

  return emparejadas.map((materia) => ({
    ...materia,
    docentes: Object.fromEntries(
      Object.entries(materia.docentes).map(([codigo, docentes]) => [
        codigo,
        docentes.map((d) =>
          d.estado === "nuevo"
            ? {
                ...d,
                anterior: d.anterior && {
                  ...d.anterior,
                  recibidoDesdeVinculo: recibidos.get(d.anterior.codigo)
                },
                candidatos: d.candidatos.map((c) => ({
                  ...c,
                  menciones: resumirMenciones(
                    d.nombreSiu,
                    c.nombre,
                    comentarios.get(c.codigo) ?? []
                  )
                }))
              }
            : d
        )
      ])
    )
  }));
}
