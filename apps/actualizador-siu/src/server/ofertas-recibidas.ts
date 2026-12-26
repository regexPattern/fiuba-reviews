import "server-only";
import type { Transaccion } from "./db";
import type { OfertaRecibida } from "@/model/preparacion/preparacion";
import { getOfertasRecibidas } from "@/server/db/queries/ofertas";
import { parsearOfertas } from "@fiuba-reviews/parser-siu";

/** La carrera sale de la base porque el encabezado del SIU puede escribirla distinto. */
export async function leerOfertasRecibidas(tx: Transaccion) {
  const recibidas = await getOfertasRecibidas(tx);
  return recibidas.map(({ contenido, ...recibida }) => {
    const { carrera, codigoCarrera } = recibida;
    const ofertas = parsearOfertas(contenido).map((oferta): OfertaRecibida => ({
      ...oferta,
      carrera,
      codigoCarrera
    }));
    return { ...recibida, ofertas };
  });
}
