"use server";

import { z } from "zod";
import {
  ConflictoAplicacion,
  ConflictoReasignacion,
  SchemaPlanificacionMateria,
  verificarPlanificacion,
  type AccionDocente,
  type PlanificacionConOferta,
  type PlanificacionMateria
} from "@/model/aplicacion/aplicacion";
import { planificarCatedras, type PlanificacionCatedras } from "@/model/aplicacion/catedras";
import { normalizarNombre } from "@/model/nombres";
import { compararCuatrimestres, formatearCuatrimestre } from "@/model/ofertas";
import { aplicarCatedras, getCatedrasRegistradas } from "@/server/db/queries/catedras";
import { getDocentesRegistrados } from "@/server/db/queries/docentes";
import { guardarDecisionesGrafias } from "@/server/db/queries/grafias";
import {
  cambiarCodigoMateria,
  darDeAltaMateria,
  getUltimasActualizaciones,
  marcarActualizacion,
  refrescarVistas
} from "@/server/db/queries/materias";
import {
  copiarDocente,
  darDeAltaDocente,
  desvincularDocente,
  guardarNombreCompleto,
  revincularDocente,
  transferirVinculo,
  vincularDocente
} from "@/server/db/queries/vinculos";
import { db, type Transaccion } from "./db";
import { guardarHorarios, informarHorarios } from "./horarios";
import { logger } from "./logger";
import {
  evaluarMateriasRecibidas,
  publicarOfertasProcesadas,
  registrarOfertasProcesadas
} from "./ofertas-procesadas";
import { leerOfertasRecibidas } from "./ofertas-recibidas";

const log = logger.child({ scope: "aplicacion" });

async function aplicarAccion(accion: AccionDocente, codigoMateria: string, tx: Transaccion) {
  const { nombreSiu } = accion;
  let destino: string;
  switch (accion.tipo) {
    case "mantener":
      return accion.codigo;
    case "revincular":
      await revincularDocente(accion.codigo, nombreSiu, tx);
      await guardarNombreCompleto(accion.codigo, accion.nombre, tx);
      return accion.codigo;
    case "vincular":
      destino = accion.codigo;
      break;
    case "copiar":
      destino = await copiarDocente({ codigo: accion.codigo, codigoMateria }, tx);
      break;
    case "alta":
      destino = await darDeAltaDocente(accion.nombre, codigoMateria, tx);
      break;
  }
  if (accion.desvinculo?.mover) {
    await transferirVinculo({ nombreSiu, de: accion.desvinculo.codigo, a: destino }, tx);
  } else {
    await vincularDocente(destino, nombreSiu, tx);
  }
  if (accion.tipo !== "alta") {
    await guardarNombreCompleto(destino, accion.nombre, tx);
  }
  return destino;
}

async function verificarYNombrar(planificacion: PlanificacionMateria, tx: Transaccion) {
  const { codigo, nombres } = planificacion;
  const registrados = (await getDocentesRegistrados([codigo], tx)).get(codigo) ?? [];
  verificarPlanificacion(planificacion, registrados);
  for (const { codigo: codigoDocente, nombre } of nombres) {
    await guardarNombreCompleto(codigoDocente, nombre, tx);
  }
}

async function verificarCuatrimestre(
  { codigo, cuatrimestre }: PlanificacionConOferta,
  tx: Transaccion
) {
  const ultima = (await getUltimasActualizaciones([codigo], tx)).get(codigo);
  if (ultima && compararCuatrimestres(cuatrimestre, ultima) < 0) {
    throw new ConflictoAplicacion(
      `${codigo} ya tiene aplicada la oferta del ${formatearCuatrimestre(ultima)}, posterior a la del ${formatearCuatrimestre(cuatrimestre)}. Volvé a preparar la revisión.`
    );
  }
}

async function aplicarMateria(
  planificacion: PlanificacionConOferta,
  tx: Transaccion
): Promise<PlanificacionCatedras> {
  const { codigo } = planificacion;
  if (planificacion.esAlta) {
    await darDeAltaMateria(
      { codigo, nombre: planificacion.nombre },
      planificacion.codigosCarreras,
      tx
    );
  } else if (planificacion.codigoEnBase !== codigo) {
    const cambio = { de: planificacion.codigoEnBase, a: codigo, nombre: planificacion.nombre };
    if (!(await cambiarCodigoMateria(cambio, tx))) {
      throw new ConflictoAplicacion(`No se pudo pasar ${cambio.de} a ${codigo}.`);
    }
  }
  await verificarCuatrimestre(planificacion, tx);
  await verificarYNombrar(planificacion, tx);

  for (const accion of planificacion.docentes) {
    if ("desvinculo" in accion && accion.desvinculo && !accion.desvinculo.mover) {
      await desvincularDocente(accion.desvinculo.codigo, tx);
    }
  }

  // Las transferencias corren antes de los demás vínculos para leer y liberar el vínculo anterior
  // antes de que otra acción lo pise.
  const docentes = [
    ...planificacion.docentes.filter((a) => "desvinculo" in a && a.desvinculo?.mover),
    ...planificacion.docentes.filter((a) => !("desvinculo" in a && a.desvinculo?.mover))
  ];
  const codigos = new Map<string, string>();
  for (const accion of docentes) {
    codigos.set(normalizarNombre(accion.nombreSiu), await aplicarAccion(accion, codigo, tx));
  }

  const catedras = planificarCatedras(
    planificacion.catedras,
    codigos,
    await getCatedrasRegistradas([codigo], tx)
  );
  await aplicarCatedras(codigo, catedras, tx);
  await guardarDecisionesGrafias(codigo, planificacion.grafias, tx);
  await marcarActualizacion(codigo, planificacion.cuatrimestre, tx);
  return catedras;
}

export async function aplicarRevision(planificaciones: PlanificacionMateria[]) {
  const datos = z.array(SchemaPlanificacionMateria).min(1).safeParse(planificaciones);
  if (!datos.success) {
    return { ok: false, error: "La revisión no es válida." } as const;
  }
  const inicio = performance.now();
  try {
    const { ofertasProcesadas, horarios, ...resumen } = await db.transaction(
      async (tx) => {
        const resumen = {
          materias: 0,
          catedrasCreadas: 0,
          catedrasActivadas: 0,
          catedrasDesactivadas: 0
        };
        for (const planificacion of datos.data) {
          resumen.materias++;
          if (planificacion.tipo === "solo-nombres") {
            await verificarYNombrar(planificacion, tx);
            continue;
          }
          const catedras = await aplicarMateria(planificacion, tx);
          resumen.catedrasCreadas += catedras.crear.length;
          resumen.catedrasActivadas += catedras.activar.length;
          resumen.catedrasDesactivadas += catedras.desactivar.length;
        }
        await refrescarVistas(tx);
        const recibidas = await leerOfertasRecibidas(tx);
        const evaluadas = await evaluarMateriasRecibidas(
          tx,
          recibidas,
          datos.data.filter((p) => p.tipo === "con-oferta")
        );
        return {
          ...resumen,
          ofertasProcesadas: await registrarOfertasProcesadas(tx, recibidas, evaluadas),
          horarios: await guardarHorarios(tx, evaluadas)
        };
      },
      { isolationLevel: "serializable" }
    );
    log.info(
      { ...resumen, duracionMs: Math.round(performance.now() - inicio) },
      "revisión aplicada"
    );
    informarHorarios(horarios);
    const estadoSitio = await publicarOfertasProcesadas(ofertasProcesadas);
    return { ok: true, ...resumen, ofertasProcesadas, estadoSitio } as const;
  } catch (error) {
    if (error instanceof ConflictoAplicacion || error instanceof ConflictoReasignacion) {
      return { ok: false, error: error.message } as const;
    }
    for (let causa: unknown = error; causa instanceof Error; causa = causa.cause) {
      if ("code" in causa && ["40001", "40P01", "23505"].includes(String(causa.code))) {
        return {
          ok: false,
          error: "Los datos están en conflicto. Volvé a preparar la revisión."
        } as const;
      }
    }
    log.error({ err: error }, "no se pudo aplicar la revisión");
    return {
      ok: false,
      error: "No se pudo aplicar la revisión. El detalle está en la terminal."
    } as const;
  }
}
