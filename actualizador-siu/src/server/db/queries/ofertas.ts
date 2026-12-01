import "server-only";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/server/db";

const { ofertaComisionesRaw: raw, carrera, cuatrimestre } = schema;

/** Devuelve las ofertas crudas recibidas, de la más nueva a la más vieja. */
export async function getOfertasRecibidas(conexion: Pick<typeof db, "select"> = db) {
  return conexion
    .select({
      carrera: carrera.nombre,
      cuatrimestre: { numero: cuatrimestre.numero, anio: cuatrimestre.anio },
      contenido: raw.contenido
    })
    .from(raw)
    .innerJoin(carrera, eq(carrera.codigo, raw.codigoCarrera))
    .innerJoin(cuatrimestre, eq(cuatrimestre.codigo, raw.codigoCuatrimestre))
    .orderBy(desc(cuatrimestre.anio), desc(cuatrimestre.numero), carrera.nombre);
}
