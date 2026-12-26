import "server-only";
import { sql } from "drizzle-orm";
import { normalizarNombre } from "@/model/nombres";
import { claveGrafias, type DecisionGrafias } from "@/model/preparacion/grafias";
import { schema, type Transaccion } from "@/server/db";

export async function getDecisionesGrafias(
  conexion: Transaccion
): Promise<Map<string, DecisionGrafias[]>> {
  const filas = await conexion.select().from(schema.decisionGrafias);
  const porMateria = new Map<string, DecisionGrafias[]>();
  for (const { codigoMateria, grafiaA, grafiaB, conservada } of filas) {
    const decisiones = porMateria.get(codigoMateria) ?? [];
    decisiones.push({ grafias: [grafiaA, grafiaB], conservada });
    porMateria.set(codigoMateria, decisiones);
  }
  return porMateria;
}

export async function guardarDecisionesGrafias(
  codigoMateria: string,
  decisiones: DecisionGrafias[],
  conexion: Transaccion
) {
  const conservadas = new Map(
    decisiones.map((d) => [claveGrafias(d.grafias), d.conservada && normalizarNombre(d.conservada)])
  );
  if (!conservadas.size) {
    return;
  }
  await conexion
    .insert(schema.decisionGrafias)
    .values(
      [...conservadas].map(([clave, conservada]) => {
        const [grafiaA, grafiaB] = clave.split("\n") as [string, string];
        return { codigoMateria, grafiaA, grafiaB, conservada };
      })
    )
    .onConflictDoUpdate({
      target: [
        schema.decisionGrafias.codigoMateria,
        schema.decisionGrafias.grafiaA,
        schema.decisionGrafias.grafiaB
      ],
      set: { conservada: sql`excluded.conservada` }
    });
}
