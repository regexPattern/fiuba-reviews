import "server-only";
import type { Transaccion } from "./db";
import {
  buscarOfertasProcesadas,
  evaluarMaterias,
  type EleccionAportes,
  type Envio,
  type MateriaAplicada,
  type MateriaEvaluada,
  type OfertaProcesada
} from "@/model/aplicacion/ofertas-procesadas";
import { formatearCuatrimestre } from "@/model/ofertas";
import { getCatedrasRegistradas } from "@/server/db/queries/catedras";
import { getDocentesVinculados } from "@/server/db/queries/docentes";
import { getDecisionesGrafias } from "@/server/db/queries/grafias";
import { getUltimasActualizaciones } from "@/server/db/queries/materias";
import { marcarOfertaProcesada } from "@/server/db/queries/ofertas";
import { logger } from "./logger";
import { revalidarOfertasSitio } from "./revalidacion";

const log = logger.child({ scope: "ofertas procesadas" });

export async function evaluarMateriasRecibidas(
  tx: Transaccion,
  envios: Envio[],
  elecciones?: EleccionAportes[]
) {
  const ofertas = envios.flatMap((e) => e.ofertas);
  const codigos = [...new Set(ofertas.flatMap((o) => o.materias.map((m) => m.codigo)))];
  return evaluarMaterias(
    ofertas,
    await getDecisionesGrafias(tx),
    await getMateriasAplicadas(codigos, tx),
    elecciones
  );
}

export async function registrarOfertasProcesadas(
  tx: Transaccion,
  envios: Envio[],
  evaluadas: MateriaEvaluada[]
) {
  const procesadas = buscarOfertasProcesadas(envios, evaluadas);
  for (const { codigoCarrera, codigoCuatrimestre } of procesadas) {
    await marcarOfertaProcesada(codigoCarrera, codigoCuatrimestre, tx);
  }
  return procesadas.map(({ carrera, cuatrimestre }) => ({ carrera, cuatrimestre }));
}

/** Va después de confirmar la transacción, para que el sitio lea el estado nuevo. */
export async function publicarOfertasProcesadas(
  ofertas: Pick<OfertaProcesada, "carrera" | "cuatrimestre">[]
) {
  if (!ofertas.length) {
    return "sin-cambios" as const;
  }
  for (const { carrera, cuatrimestre } of ofertas) {
    log.info({ carrera, cuatrimestre: formatearCuatrimestre(cuatrimestre) }, "oferta procesada");
  }
  return revalidarOfertasSitio();
}

async function getMateriasAplicadas(
  codigos: string[],
  tx: Transaccion
): Promise<Map<string, MateriaAplicada>> {
  const vinculados = Map.groupBy(await getDocentesVinculados(tx), (v) => v.materia.codigo);
  const catedras = Map.groupBy(await getCatedrasRegistradas(codigos, tx), (c) => c.codigoMateria);
  const ultimasActualizaciones = await getUltimasActualizaciones(codigos, tx);
  return new Map(
    codigos.map((codigo) => [
      codigo,
      {
        ultimaActualizacion: ultimasActualizaciones.get(codigo) ?? null,
        vinculados: (vinculados.get(codigo) ?? []).map((v) => v.docente),
        catedras: catedras.get(codigo) ?? []
      }
    ])
  );
}
