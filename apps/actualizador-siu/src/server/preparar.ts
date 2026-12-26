"use server";

import {
  planificarCodigos,
  type MateriaConCodigo,
  type SincronizacionCodigos
} from "@/model/codigos";
import { ausentesSinNombre, emparejarDocentes, type DocenteEmparejado } from "@/model/docentes";
import { formatearCuatrimestre } from "@/model/ofertas";
import { motivoApartada } from "@/model/preparacion/apartadas";
import { docentesPublicados } from "@/model/preparacion/deduccion";
import {
  consolidarOfertas,
  estaAlDia,
  materiasSoloNombres,
  type MateriaDeducida,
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
import { getDecisionesGrafias } from "@/server/db/queries/grafias";
import {
  cambiarCodigoMateria,
  getMateriasRegistradas,
  getUltimasActualizaciones,
  refrescarVistas
} from "@/server/db/queries/materias";
import { db, type Transaccion } from "./db";
import { guardarHorarios, informarHorarios } from "./horarios";
import { logger } from "./logger";
import {
  evaluarMateriasRecibidas,
  publicarOfertasProcesadas,
  registrarOfertasProcesadas
} from "./ofertas-procesadas";
import { leerOfertasRecibidas } from "./ofertas-recibidas";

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

  const {
    estadisticas,
    sincronizacionCodigos,
    materias,
    soloNombres,
    carrerasSinPlan,
    ofertasProcesadas,
    horarios
  } = await db.transaction(
    async (tx) => {
      const recibidas = await leerOfertasRecibidas(tx);
      informarRecibidas(recibidas);

      const consolidadas = consolidarOfertas(
        recibidas.flatMap((r) => r.ofertas),
        await getDecisionesGrafias(tx)
      );
      const sincronizacionCodigos = await sincronizarCodigosOfertados(consolidadas.materias, tx);
      const materias = await emparejarMaterias(consolidadas.materias, sincronizacionCodigos, tx);
      const evaluadas = await evaluarMateriasRecibidas(tx, recibidas);

      return {
        estadisticas: consolidadas.estadisticas,
        sincronizacionCodigos,
        materias,
        soloNombres: materiasSoloNombres(consolidadas.materias, await getDocentesVinculados(tx)),
        carrerasSinPlan: unicos(recibidas.filter((r) => !r.tienePlanVigente).map((r) => r.carrera)),
        // Una oferta puede llegar con todas sus materias ya al día y no tener nada que aplicar.
        ofertasProcesadas: await registrarOfertasProcesadas(tx, recibidas, evaluadas),
        horarios: await guardarHorarios(tx, evaluadas)
      };
    },
    { isolationLevel: "serializable" }
  );

  await publicarOfertasProcesadas(ofertasProcesadas);
  informarHorarios(horarios);
  informarApartadas(materias);

  if (carrerasSinPlan.length > 0) {
    log.warn({ carreras: carrerasSinPlan }, "hay ofertas de carreras sin plan vigente");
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

  return { estadisticas: resumen, sincronizacionCodigos, materias, soloNombres, carrerasSinPlan };
}

function informarRecibidas(recibidas: Awaited<ReturnType<typeof leerOfertasRecibidas>>) {
  log.info({ ofertas: recibidas.length }, "ofertas recibidas encontradas");
  for (const { carrera, cuatrimestre, ofertas } of recibidas) {
    if (ofertas.length === 0) {
      log.warn(
        { carrera, cuatrimestre: formatearCuatrimestre(cuatrimestre) },
        "la oferta recibida no tiene ningún período reconocible"
      );
    }
  }
}

function informarApartadas(materias: MateriaPreparada[]) {
  const porMotivo = Map.groupBy(materias, (m) => motivoApartada(m, m.ultimaActualizacion));
  for (const [motivo, apartadas] of porMotivo) {
    if (motivo) {
      log.warn({ motivo, materias: apartadas.map((m) => m.codigo) }, "hay materias apartadas");
    }
  }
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
  materias: MateriaDeducida[],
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

  const emparejadas = materias.map((materia): MateriaPreparada => {
    const { codigo } = materia;
    const publicados = docentesPublicados(materia.aportes);
    const docentes: MateriaPreparada["docentes"] = {};
    const ausentes: MateriaPreparada["ausentes"] = {};
    const catedrasRegistradas: MateriaPreparada["catedrasRegistradas"] = {};
    for (const buscada of materiasBuscadas(codigo)) {
      const registrados = docentesRegistrados.get(buscada) ?? [];
      docentes[buscada] = emparejarDocentes(
        buscada,
        publicados,
        registrados,
        materia.catedras,
        colegas,
        comentarios
      );
      ausentes[buscada] = ausentesSinNombre(buscada, docentes[buscada], registrados);
      catedrasRegistradas[buscada] = catedrasPorMateria.get(buscada) ?? [];
    }
    const ultimaActualizacion = ultimasActualizaciones.get(codigo) ?? null;
    return {
      ...materia,
      catedrasRegistradas,
      docentes,
      ausentes,
      ultimaActualizacion,
      estaAlDia: estaAlDia(materia, docentes[codigo]!, ausentes[codigo]!, {
        ultimaActualizacion,
        catedras: catedrasRegistradas[codigo]!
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
