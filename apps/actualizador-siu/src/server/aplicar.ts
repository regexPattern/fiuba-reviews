"use server";

import { z } from "zod";
import {
  ConflictoAplicacion,
  SchemaPlanificacionMateria,
  type PlanificacionMateria
} from "@/model/aplicacion/aplicacion";
import { aplicarMateria, type DependenciasAplicacion } from "@/model/aplicacion/ejecucion";
import { ConflictoReasignacion } from "@/model/revision/reasignacion";
import { aplicarCatedras, getCatedrasRegistradas } from "@/server/db/queries/catedras";
import { getDocentesRegistrados } from "@/server/db/queries/docentes";
import {
  cambiarCodigoMateria,
  darDeAltaMateria,
  marcarActualizacion,
  refrescarVistas
} from "@/server/db/queries/materias";
import {
  copiarDocente,
  darDeAltaDocente,
  desvincularDocente,
  revincularDocente,
  transferirVinculo,
  vincularDocente
} from "@/server/db/queries/vinculos";
import { db, type Transaccion } from "./db";
import { logger } from "./logger";

const log = logger.child({ scope: "aplicacion" });

function dependenciasAplicacion(tx: Transaccion): DependenciasAplicacion {
  return {
    darDeAltaMateria: (materia, carreras) => darDeAltaMateria(materia, carreras, tx),
    cambiarCodigoMateria: (cambio) => cambiarCodigoMateria(cambio, tx),
    getDocentesRegistrados: async (codigo) =>
      (await getDocentesRegistrados([codigo], tx)).get(codigo) ?? [],
    darDeAltaDocente: (nombre, codigoMateria) => darDeAltaDocente(nombre, codigoMateria, tx),
    copiarDocente: (codigo, codigoMateria) => copiarDocente({ codigo, codigoMateria }, tx),
    vincularDocente: (codigo, nombreSiu) => vincularDocente(codigo, nombreSiu, tx),
    revincularDocente: (codigo, nombreSiu) => revincularDocente(codigo, nombreSiu, tx),
    desvincularDocente: (codigo) => desvincularDocente(codigo, tx),
    transferirVinculo: async (transferencia) => {
      await transferirVinculo(transferencia, tx);
    },
    getCatedrasRegistradas: (codigo) => getCatedrasRegistradas(codigo, tx),
    aplicarCatedras: (codigo, planificacion) => aplicarCatedras(codigo, planificacion, tx),
    marcarActualizacion: (codigo, cuatrimestre) => marcarActualizacion(codigo, cuatrimestre, tx)
  };
}

export async function aplicarRevision(planificaciones: PlanificacionMateria[]) {
  const datos = z.array(SchemaPlanificacionMateria).min(1).safeParse(planificaciones);
  if (!datos.success) {
    return { ok: false, error: "La revisión no es válida." } as const;
  }
  const inicio = performance.now();
  try {
    const resumen = await db.transaction(
      async (tx) => {
        const resumen = {
          materias: 0,
          catedrasCreadas: 0,
          catedrasActivadas: 0,
          catedrasDesactivadas: 0
        };
        const dependencias = dependenciasAplicacion(tx);
        for (const planificacion of datos.data) {
          const catedras = await aplicarMateria(planificacion, dependencias);
          resumen.materias++;
          resumen.catedrasCreadas += catedras.crear.length;
          resumen.catedrasActivadas += catedras.activar.length;
          resumen.catedrasDesactivadas += catedras.desactivar.length;
        }
        await refrescarVistas(tx);
        return resumen;
      },
      { isolationLevel: "serializable" }
    );
    log.info(
      { ...resumen, duracionMs: Math.round(performance.now() - inicio) },
      "revisión aplicada"
    );
    return { ok: true, ...resumen } as const;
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
