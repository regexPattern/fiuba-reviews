import "server-only";
import type { Transaccion } from "./db";
import {
  buscarOfertasProcesadas,
  type MateriaAplicada,
  type OfertaProcesada
} from "@/model/aplicacion/ofertas-procesadas";
import { formatearCuatrimestre } from "@/model/ofertas";
import { getCatedrasRegistradas } from "@/server/db/queries/catedras";
import { getDocentesVinculados } from "@/server/db/queries/docentes";
import { getDecisionesGrafias } from "@/server/db/queries/grafias";
import { getUltimasActualizaciones } from "@/server/db/queries/materias";
import { registrarOfertaProcesada } from "@/server/db/queries/ofertas";
import { logger } from "./logger";
import { leerOfertasRecibidas } from "./ofertas-recibidas";
import { revalidarOfertasSitio } from "./revalidacion";

const log = logger.child({ scope: "ofertas procesadas" });

/** Devuelve solo las ofertas que no estaban registradas. */
export async function registrarOfertasProcesadas(tx: Transaccion) {
  const envios = await leerOfertasRecibidas(tx);
  const codigos = [
    ...new Set(envios.flatMap((e) => e.ofertas.flatMap((o) => o.materias.map((m) => m.codigo))))
  ];
  const procesadas = buscarOfertasProcesadas(
    envios,
    await getDecisionesGrafias(tx),
    await getMateriasAplicadas(codigos, tx)
  );

  const nuevas: typeof procesadas = [];
  for (const procesada of procesadas) {
    if (await registrarOfertaProcesada(procesada, tx)) {
      nuevas.push(procesada);
    }
  }
  return nuevas.map(({ carrera, cuatrimestre }) => ({ carrera, cuatrimestre }));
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
