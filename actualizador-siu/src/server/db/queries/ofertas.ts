import "server-only";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/server/db";

const { ofertaComisionesRaw: raw, carrera, cuatrimestre } = schema;

/** Devuelve las ofertas crudas recibidas, de la más nueva a la más vieja. */
export async function getOfertasRecibidas() {
  return db
    .select({
      carrera: carrera.nombre,
      cuatrimestre: { numero: cuatrimestre.numero, anio: cuatrimestre.anio },
      caracteres: sql<number>`length(${raw.contenido})`.mapWith(Number)
    })
    .from(raw)
    .innerJoin(carrera, eq(carrera.codigo, raw.codigoCarrera))
    .innerJoin(cuatrimestre, eq(cuatrimestre.codigo, raw.codigoCuatrimestre))
    .orderBy(desc(cuatrimestre.anio), desc(cuatrimestre.numero), carrera.nombre);
}
