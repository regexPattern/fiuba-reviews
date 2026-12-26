import "server-only";
import type { Cuatrimestre } from "@/model/ofertas";
import { and, eq } from "drizzle-orm";
import { schema, type Transaccion } from "@/server/db";

export async function registrarCuatrimestre(
  { numero, anio }: Cuatrimestre,
  conexion: Transaccion
): Promise<number> {
  await conexion.insert(schema.cuatrimestre).values({ numero, anio }).onConflictDoNothing();
  const [registrado] = await conexion
    .select({ codigo: schema.cuatrimestre.codigo })
    .from(schema.cuatrimestre)
    .where(and(eq(schema.cuatrimestre.numero, numero), eq(schema.cuatrimestre.anio, anio)));
  return registrado!.codigo;
}
