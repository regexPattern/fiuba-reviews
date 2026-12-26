import "server-only";
import type { Cuatrimestre } from "@/model/ofertas";
import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { schema, type Transaccion } from "@/server/db";

const tabla = schema.ofertaComisiones;

export async function getOfertasRecibidas(conexion: Transaccion) {
  const filas = await conexion
    .select({
      carrera: schema.carrera.nombre,
      codigoCarrera: schema.carrera.codigo,
      codigoPlanVigente: schema.plan.codigo,
      cuatrimestre: { numero: schema.cuatrimestre.numero, anio: schema.cuatrimestre.anio },
      codigoCuatrimestre: tabla.codigoCuatrimestre,
      procesada: tabla.procesada,
      contenido: sql<string>`${tabla.contenido}`
    })
    .from(tabla)
    .innerJoin(schema.carrera, eq(schema.carrera.codigo, tabla.codigoCarrera))
    .innerJoin(schema.cuatrimestre, eq(schema.cuatrimestre.codigo, tabla.codigoCuatrimestre))
    .leftJoin(
      schema.plan,
      and(eq(schema.plan.codigoCarrera, schema.carrera.codigo), eq(schema.plan.vigente, true))
    )
    .where(isNotNull(tabla.contenido))
    .orderBy(
      desc(schema.cuatrimestre.anio),
      desc(schema.cuatrimestre.numero),
      schema.carrera.nombre
    );
  return filas.map(({ codigoPlanVigente, cuatrimestre, ...oferta }) => ({
    ...oferta,
    cuatrimestre: cuatrimestre as Cuatrimestre,
    tienePlanVigente: codigoPlanVigente !== null
  }));
}

export async function marcarOfertaProcesada(
  codigoCarrera: number,
  codigoCuatrimestre: number,
  conexion: Transaccion
) {
  await conexion
    .update(tabla)
    .set({ procesada: true })
    .where(
      and(eq(tabla.codigoCarrera, codigoCarrera), eq(tabla.codigoCuatrimestre, codigoCuatrimestre))
    );
}
