"use server";

import type { MateriaOfertada } from "@/model/ofertas";
import { sincronizarCodigos, type MateriaConCodigo, type ResumenCodigos } from "@/model/codigos";
import { emparejarDocentes } from "@/model/docentes";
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

  const { materias, resumen, codigos } = await db.transaction(
    async (tx) => {
      const recibidas = await getOfertasRecibidas(tx);
      log.info({ ofertas: recibidas.length }, "ofertas recibidas encontradas");

      const consolidadas = consolidarOfertas(recibidas);
      return {
        ...consolidadas,
        codigos: await sincronizarCodigosOfertados(consolidadas.materias, tx)
      };
    },
    { isolationLevel: "serializable" }
  );

  if (resumen.sinPeriodos.length > 0) {
    log.warn({ ofertas: resumen.sinPeriodos }, "hay ofertas sin ningún período reconocible");
  }

  if (resumen.sinCatedras.length > 0) {
    log.warn(
      { materias: resumen.sinCatedras.map((m) => m.codigo) },
      "hay materias sin comisiones de cursada con docentes"
    );
  }

  log.info(
    {
      ofertas: resumen.ofertas.length,
      tapadas: resumen.tapadas.length,
      materias: materias.length,
      catedras: resumen.catedras,
      docentes: resumen.docentes
    },
    "ofertas leídas"
  );

  for (const cambio of codigos.aplicados) {
    log.info(cambio, "código de materia cambiado");
  }

  for (const fallido of codigos.fallidos) {
    log.error(fallido, "no se pudo cambiar el código de la materia");
  }

  if (codigos.ambiguos.length > 0) {
    log.warn(
      { materias: codigos.ambiguos },
      "hay materias de la oferta que coinciden con más de una materia no identificada"
    );
  }

  if (codigos.sinRegistrar.length > 0) {
    log.warn(
      { materias: codigos.sinRegistrar.map((m) => m.codigo) },
      "hay materias de la oferta que no están en la base"
    );
  }

  const preparadas = await emparejarMaterias(materias, codigos);

  log.info(
    {
      codigosSincronizados: codigos.aplicados.length,
      sinRegistrar: codigos.sinRegistrar.length,
      conflictos: codigos.ambiguos.length + codigos.fallidos.length,
      noIdentificadasSinOferta: codigos.pendientes.length,
      duracionMs: Math.round(performance.now() - inicio)
    },
    "ofertas preparadas"
  );

  return { resumen, codigos, materias: preparadas };
}

/** Identifica las materias cuyo código del SIU se resuelve sin intervención. */
function sincronizarCodigosOfertados(materias: MateriaConCodigo[], tx: Transaccion) {
  return sincronizarCodigos(materias, {
    getMateriasRegistradas: () => getMateriasRegistradas(tx),
    cambiarCodigo: (cambio) => {
      // El savepoint permite apartar un cambio que viola una FK sin abortar los demás.
      return tx.transaction((punto) => cambiarCodigoMateria(cambio, punto));
    },
    refrescarVistas: () => refrescarVistas(tx)
  });
}

/**
 * Empareja los docentes de cada materia con los de la base, una vez por cada código con el que se
 * la puede buscar: el propio y, si está sin registrar, el de cada no identificada vinculable. Así el
 * paso 2 se arma en el cliente con las decisiones del paso 1.
 */
async function emparejarMaterias(
  materias: MateriaOfertada[],
  codigos: ResumenCodigos
): Promise<MateriaPreparada[]> {
  const sinRegistrar = new Set(codigos.sinRegistrar.map((m) => m.codigo));
  const noIdentificadas = codigos.pendientes.map((m) => m.codigo);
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
