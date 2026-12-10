import "server-only";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/server/db";

export async function getOfertasRecibidas(conexion: Pick<typeof db, "select"> = db) {
  return conexion
    .select({
      carrera: schema.carrera.nombre,
      cuatrimestre: { numero: schema.cuatrimestre.numero, anio: schema.cuatrimestre.anio },
      contenido: schema.ofertaComisionesRaw.contenido
    })
    .from(schema.ofertaComisionesRaw)
    .innerJoin(schema.carrera, eq(schema.carrera.codigo, schema.ofertaComisionesRaw.codigoCarrera))
    .innerJoin(
      schema.cuatrimestre,
      eq(schema.cuatrimestre.codigo, schema.ofertaComisionesRaw.codigoCuatrimestre)
    )
    .orderBy(
      desc(schema.cuatrimestre.anio),
      desc(schema.cuatrimestre.numero),
      schema.carrera.nombre
    );
}
