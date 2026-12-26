"use server";

import {
  planificarCodigos,
  type MateriaConCodigo,
  type SincronizacionCodigos
} from "@/model/codigos";
import { ausentesSinNombre, emparejarDocentes, type DocenteEmparejado } from "@/model/docentes";
import { firmaCatedra, formatearCuatrimestre, type MateriaOfertada } from "@/model/ofertas";
import {
  consolidarOfertas,
  estaAlDia,
  materiasSoloNombres,
  type MateriaPreparada,
  type Preparacion
} from "@/model/preparacion/preparacion";
import { getCatedrasRegistradas } from "@/server/db/queries/catedras";
import {
  getColegasDocentes,
  getComentariosDocentes,
  getDocentesRegistrados,
  getDocentesVinculados,
  getRecibidoDesdeVinculo
} from "@/server/db/queries/docentes";
import {
  cambiarCodigoMateria,
  getMateriasRegistradas,
  getUltimasActualizaciones,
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
      error: "No se pudieron preparar las ofertas. El detalle está en la terminal."
    } as const;
  }
}

async function prepararOfertas(): Promise<Preparacion> {
  const inicio = performance.now();

  log.info("preparando las ofertas");

  const { estadisticas, sincronizacionCodigos, materias, soloNombres } = await db.transaction(
    async (tx) => {
      const recibidas = await getOfertasRecibidas(tx);

      log.info({ ofertas: recibidas.length }, "ofertas recibidas encontradas");

      const consolidadas = consolidarOfertas(recibidas.flatMap(parsearRecibida));
      const sincronizacionCodigos = await sincronizarCodigosOfertados(consolidadas.materias, tx);
      const materias = await emparejarMaterias(consolidadas.materias, sincronizacionCodigos, tx);

      return {
        estadisticas: consolidadas.estadisticas,
        sincronizacionCodigos,
        materias,
        soloNombres: materiasSoloNombres(consolidadas.materias, await getDocentesVinculados(tx))
      };
    },
    { isolationLevel: "serializable" }
  );

  if (estadisticas.sinCatedras.length > 0) {
    log.warn(
      { materias: estadisticas.sinCatedras.map((m) => m.codigo) },
      "hay materias sin comisiones de cursada con docentes"
    );
  }

  const { materias: cantidadMaterias, catedras, docentes } = estadisticas;
  const resumen = {
    ofertasEnUso: estadisticas.ofertasEnUso.length,
    sinMateriasEnUso: estadisticas.ofertasSinUso.length,
    materias: cantidadMaterias,
    catedras,
    docentes
  };
  log.info(
    { ofertas: resumen.ofertasEnUso + resumen.sinMateriasEnUso, ...resumen },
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

  log.info(
    {
      codigosSincronizados: sincronizacionCodigos.aplicados.length,
      sinRegistrar: sincronizacionCodigos.sinRegistrar.length,
      conflictos: sincronizacionCodigos.ambiguos.length + sincronizacionCodigos.fallidos.length,
      noIdentificadasSinOferta: sincronizacionCodigos.pendientes.length,
      soloNombres: soloNombres.length,
      alDia: materias.filter((m) => m.estaAlDia).length,
      duracionMs: Math.round(performance.now() - inicio)
    },
    "ofertas preparadas"
  );

  return { estadisticas: resumen, sincronizacionCodigos, materias, soloNombres };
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

async function sincronizarCodigosOfertados(
  ofertadas: MateriaConCodigo[],
  tx: Transaccion
): Promise<SincronizacionCodigos> {
  const planificacion = planificarCodigos(ofertadas, await getMateriasRegistradas(tx));
  const { cambios, ...resto } = planificacion;
  const sincronizacion: SincronizacionCodigos = { ...resto, aplicados: [], fallidos: [] };

  for (const cambio of cambios) {
    try {
      const aplicado = await tx.transaction((savepoint) => cambiarCodigoMateria(cambio, savepoint));
      if (aplicado) {
        sincronizacion.aplicados.push(cambio);
      } else {
        sincronizacion.fallidos.push({
          ...cambio,
          error: "El código de origen o de destino cambió."
        });
      }
    } catch (error) {
      sincronizacion.fallidos.push({ ...cambio, error: String(error) });
    }
  }

  if (sincronizacion.aplicados.length > 0) {
    await refrescarVistas(tx);
  }
  return sincronizacion;
}

type DocenteNuevo = Extract<DocenteEmparejado, { estado: "nuevo" }>;

async function emparejarMaterias(
  materias: MateriaOfertada[],
  sincronizacionCodigos: SincronizacionCodigos,
  tx: Transaccion
): Promise<MateriaPreparada[]> {
  const materiasSinRegistrar = new Set(sincronizacionCodigos.sinRegistrar.map((m) => m.codigo));
  const materiasNoIdentificadas = sincronizacionCodigos.pendientes.map((m) => m.codigo);
  const materiasBuscadas = (codigo: string) =>
    materiasSinRegistrar.has(codigo) ? [codigo, ...materiasNoIdentificadas] : [codigo];

  const codigos = unicos(materias.flatMap((m) => materiasBuscadas(m.codigo)));
  const docentesRegistrados = await getDocentesRegistrados(codigos, tx);
  const catedrasPorMateria = Map.groupBy(
    await getCatedrasRegistradas(codigos, tx),
    (c) => c.codigoMateria
  );
  const ultimasActualizaciones = await getUltimasActualizaciones(codigos, tx);
  const codigosRegistrados = unicos([...docentesRegistrados.values()].flat().map((d) => d.codigo));
  const [colegas, comentarios] = await Promise.all([
    getColegasDocentes(codigosRegistrados, tx),
    getComentariosDocentes(codigosRegistrados, tx)
  ]);

  const emparejadas = materias.map((materia) => {
    const { codigo, nombre, cuatrimestre, carreras, catedras, resolucion } = materia;
    const docentesSiu = catedras.flatMap((c) => c.docentes);
    const docentes: Record<string, DocenteEmparejado[]> = {};
    const ausentes: MateriaPreparada["ausentes"] = {};
    const firmasCatedras: MateriaPreparada["firmasCatedras"] = {};
    for (const buscada of materiasBuscadas(codigo)) {
      firmasCatedras[buscada] = (catedrasPorMateria.get(buscada) ?? []).map((c) =>
        firmaCatedra(c.docentes.map((d) => d.codigo))
      );
      const registrados = docentesRegistrados.get(buscada) ?? [];
      docentes[buscada] = emparejarDocentes(
        buscada,
        docentesSiu,
        registrados,
        catedras,
        colegas,
        comentarios
      );
      ausentes[buscada] = ausentesSinNombre(buscada, docentes[buscada], registrados);
    }
    return {
      codigo,
      nombre,
      cuatrimestre,
      carreras,
      catedras,
      firmasCatedras,
      resolucion,
      docentes,
      ausentes,
      estaAlDia: estaAlDia(materia, docentes[codigo]!, ausentes[codigo]!, {
        ultimaActualizacion: ultimasActualizaciones.get(codigo),
        catedras: catedrasPorMateria.get(codigo) ?? []
      })
    };
  });

  const docentesNuevos = emparejadas.flatMap((m) =>
    Object.values(m.docentes)
      .flat()
      .filter((d): d is DocenteNuevo => d.estado === "nuevo")
  );
  const recibidos = await getRecibidoDesdeVinculo(
    unicos(docentesNuevos.flatMap((d) => (d.anterior ? [d.anterior.codigo] : []))),
    tx
  );

  const contextualizar = (d: DocenteNuevo): DocenteNuevo => ({
    ...d,
    anterior: d.anterior && {
      ...d.anterior,
      recibidoDesdeVinculo: recibidos.get(d.anterior.codigo)
    }
  });

  return emparejadas.map((materia) => ({
    ...materia,
    docentes: Object.fromEntries(
      Object.entries(materia.docentes).map(([codigo, docentes]) => [
        codigo,
        docentes.map((d) => (d.estado === "nuevo" ? contextualizar(d) : d))
      ])
    )
  }));
}

function unicos(codigos: string[]) {
  return [...new Set(codigos)];
}
