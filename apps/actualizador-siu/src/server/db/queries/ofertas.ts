import "server-only";
import type { OfertaProcesada } from "@/model/aplicacion/ofertas-procesadas";
import { and, desc, eq } from "drizzle-orm";
import { schema, type Transaccion } from "@/server/db";
import { registrarCuatrimestre } from "@/server/db/queries/cuatrimestres";

export async function getOfertasRecibidas(conexion: Transaccion) {
  const filas = await conexion
    .select({
      carrera: schema.carrera.nombre,
      codigoCarrera: schema.carrera.codigo,
      codigoPlanVigente: schema.plan.codigo,
      cuatrimestre: { numero: schema.cuatrimestre.numero, anio: schema.cuatrimestre.anio },
      contenido: schema.ofertaComisionesRaw.contenido
    })
    .from(schema.ofertaComisionesRaw)
    .innerJoin(schema.carrera, eq(schema.carrera.codigo, schema.ofertaComisionesRaw.codigoCarrera))
    .innerJoin(
      schema.cuatrimestre,
      eq(schema.cuatrimestre.codigo, schema.ofertaComisionesRaw.codigoCuatrimestre)
    )
    .leftJoin(
      schema.plan,
      and(eq(schema.plan.codigoCarrera, schema.carrera.codigo), eq(schema.plan.vigente, true))
    )
    .orderBy(
      desc(schema.cuatrimestre.anio),
      desc(schema.cuatrimestre.numero),
      schema.carrera.nombre
    );
  return filas.map(({ codigoPlanVigente, ...oferta }) => ({
    ...oferta,
    tienePlanVigente: codigoPlanVigente !== null
  }));
}

/** Devuelve `false` si la oferta ya estaba registrada, que se conserva como está. */
export async function registrarOfertaProcesada(
  { codigoCarrera, cuatrimestre, materias }: OfertaProcesada,
  conexion: Transaccion
) {
  const registradas = await conexion
    .insert(schema.ofertaComisiones)
    .values({
      codigoCarrera,
      codigoCuatrimestre: await registrarCuatrimestre(cuatrimestre, conexion),
      contenido: materias
    })
    .onConflictDoNothing()
    .returning({ codigoCarrera: schema.ofertaComisiones.codigoCarrera });
  return registradas.length > 0;
}
