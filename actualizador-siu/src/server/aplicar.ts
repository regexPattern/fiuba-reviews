"use server";

import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import {
  ConflictoAplicacion,
  SchemaPlanMateria,
  verificarPlan,
  type PlanMateria
} from "@/model/aplicacion/aplicacion";
import { planificarCatedras } from "@/model/aplicacion/catedras";
import { normalizarNombre } from "@/model/nombres";
import { ConflictoReasignacion } from "@/model/revision/reasignacion";
import { aplicarCatedras, getCatedrasRegistradas } from "@/server/db/queries/catedras";
import { getDocentesRegistrados } from "@/server/db/queries/docentes";
import {
  cambiarCodigoMateria,
  darDeAltaMateria,
  marcarActualizacion,
  refrescarVistas
} from "@/server/db/queries/materias";
import { copiarDocente, vincularDocente } from "@/server/db/queries/vinculos";
import { db, schema, type Transaccion } from "./db";
import { logger } from "./logger";

const log = logger.child({ scope: "aplicacion" });
const { docente } = schema;

async function aplicarMateria(plan: PlanMateria, tx: Transaccion) {
  const { codigo } = plan;
  if (plan.esAlta) {
    await darDeAltaMateria({ codigo, nombre: plan.nombre }, plan.carreras, tx);
  } else if (plan.codigoEnBase !== codigo) {
    const cambio = { de: plan.codigoEnBase, a: codigo, nombre: plan.nombre };
    if (!(await cambiarCodigoMateria(cambio, tx)))
      throw new ConflictoAplicacion(`No se pudo pasar ${cambio.de} a ${codigo}.`);
  }
  verificarPlan(plan, (await getDocentesRegistrados([codigo], tx)).get(codigo) ?? []);

  // Se desvincula antes de vincular por `docente_codigo_materia_nombre_siu_key`. Los que pasan lo
  // recibido se desvinculan en `vincularDocente`.
  for (const accion of plan.docentes) {
    if ("desvinculo" in accion && accion.desvinculo && !accion.desvinculo.mover) {
      await tx
        .update(docente)
        .set({ nombreSiu: null, fechaVinculo: null })
        .where(eq(docente.codigo, accion.desvinculo.codigo));
    }
  }

  const codigos = new Map<string, string>();
  for (const accion of plan.docentes) {
    const { nombreSiu } = accion;
    let destino: string;
    if (accion.tipo === "mantener") {
      codigos.set(normalizarNombre(nombreSiu), accion.codigo);
      continue;
    }
    if (accion.tipo === "revincular") {
      await tx.update(docente).set({ nombreSiu }).where(eq(docente.codigo, accion.codigo));
      codigos.set(normalizarNombre(nombreSiu), accion.codigo);
      continue;
    }
    if (accion.tipo === "vincular") destino = accion.codigo;
    else if (accion.tipo === "copiar")
      destino = await copiarDocente({ codigo: accion.codigo, codigoMateria: codigo }, tx);
    else {
      const { nombres, apellidos } = accion.nombre;
      const [alta] = await tx
        .insert(docente)
        .values({
          nombre: apellidos,
          nombres: nombres.trim() || null,
          apellidos,
          codigoMateria: codigo
        })
        .returning({ codigo: docente.codigo });
      destino = alta!.codigo;
    }
    if (accion.desvinculo?.mover) {
      await vincularDocente({ nombreSiu, de: accion.desvinculo.codigo, a: destino }, tx);
    } else {
      await tx
        .update(docente)
        .set({ nombreSiu, fechaVinculo: sql`now()` })
        .where(eq(docente.codigo, destino));
    }
    codigos.set(normalizarNombre(nombreSiu), destino);
  }

  const catedras = planificarCatedras(
    plan.catedras,
    codigos,
    await getCatedrasRegistradas(codigo, tx)
  );
  await aplicarCatedras(codigo, catedras, tx);
  await marcarActualizacion(codigo, plan.cuatrimestre, tx);
  return catedras;
}

/** Escribe en la base la revisión de todas las materias, en una sola transacción. */
export async function aplicarRevision(planes: PlanMateria[]) {
  const datos = z.array(SchemaPlanMateria).min(1).safeParse(planes);
  if (!datos.success) return { ok: false, error: "La revisión no es válida." } as const;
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
        for (const plan of datos.data) {
          const catedras = await aplicarMateria(plan, tx);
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
    if (error instanceof ConflictoAplicacion || error instanceof ConflictoReasignacion)
      return { ok: false, error: error.message } as const;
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
