import "server-only";
import type { Transaccion } from "./db";
import type { MateriaEvaluada } from "@/model/aplicacion/ofertas-procesadas";
import { deducirHorarios, type HorariosMateria } from "@/model/aplicacion/horarios";
import { formatearCuatrimestre } from "@/model/ofertas";
import { reemplazarComisiones } from "@/server/db/queries/comisiones";
import { registrarCuatrimestre } from "@/server/db/queries/cuatrimestres";
import { logger } from "./logger";

const log = logger.child({ scope: "horarios" });

export async function guardarHorarios(tx: Transaccion, evaluadas: MateriaEvaluada[]) {
  const materias = deducirHorarios(evaluadas);
  const porCuatrimestre = Map.groupBy(materias, (m) => formatearCuatrimestre(m.cuatrimestre));
  for (const delCuatrimestre of porCuatrimestre.values()) {
    await reemplazarComisiones(
      delCuatrimestre.map((m) => m.codigo),
      await registrarCuatrimestre(delCuatrimestre[0]!.cuatrimestre, tx),
      delCuatrimestre.flatMap((m) => m.comisiones),
      tx
    );
  }
  return materias;
}

/** Va después de confirmar la transacción, para no informar horarios que no se guardaron. */
export function informarHorarios(materias: HorariosMateria[]) {
  for (const { codigo, sinCatedra, horariosInvalidos, horariosDistintos } of materias) {
    for (const comision of sinCatedra) {
      log.warn(
        { materia: codigo, comision },
        "la comisión no corresponde a ninguna cátedra activa"
      );
    }
    for (const { comision, horarios } of horariosInvalidos) {
      log.warn(
        { materia: codigo, comision, horarios },
        "se descartaron clases con un horario inválido"
      );
    }
    for (const { comision, versiones } of horariosDistintos) {
      log.warn(
        { materia: codigo, comision, versiones },
        "no se guardaron los horarios de la comisión porque las carreras publican distintos"
      );
    }
  }
  const comisiones = materias.flatMap((m) => m.comisiones);
  const clases = comisiones.flatMap((c) => c.clases);
  log.info(
    {
      materias: materias.length,
      comisiones: comisiones.length,
      clases: clases.length,
      conSede: clases.filter((c) => c.sede).length
    },
    "horarios guardados"
  );
}
