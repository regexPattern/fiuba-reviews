"use server";

import { and, eq, sql } from "drizzle-orm";
import { updateTag } from "next/cache";
import { type Cuatrimestre, formatearCuatrimestre } from "@/lib/cuatrimestres";
import { buscarCarrera, leerMetadataOferta } from "@/lib/ofertas";
import { MENSAJE_ERROR_TURNSTILE } from "@/lib/turnstile";
import { tags } from "@/server/cache";
import { db, schema } from "@/server/db";
import { MENSAJE_ERROR_PAIS, esPaisPermitido } from "@/server/geo";
import { logger } from "@/server/logger";
import { esTokenTurnstileValido } from "@/server/turnstile";

export type ResultadoOferta =
  | { estado: "inicial" }
  | { estado: "enviada"; carrera: string; cuatrimestre: Cuatrimestre }
  | { estado: "error"; mensaje: string };

const MAX_CARACTERES_OFERTA = 200_000;

const log = logger.child({ scope: "enviarOferta" });

export async function enviarOferta(
  _anterior: ResultadoOferta,
  formData: FormData
): Promise<ResultadoOferta> {
  if (!(await esPaisPermitido())) {
    return { estado: "error", mensaje: MENSAJE_ERROR_PAIS };
  }

  if (!(await esTokenTurnstileValido(formData.get("turnstile")))) {
    return { estado: "error", mensaje: MENSAJE_ERROR_TURNSTILE };
  }

  const contenido = formData.get("contenido");

  if (typeof contenido !== "string" || contenido.length > MAX_CARACTERES_OFERTA) {
    return { estado: "error", mensaje: "El contenido enviado no es válido." };
  }

  const lectura = leerMetadataOferta(contenido);

  if ("error" in lectura) {
    return { estado: "error", mensaje: lectura.error };
  }

  const { metadata } = lectura;

  const carrera = buscarCarrera(await db.select().from(schema.carrera), metadata.carrera);

  if (!carrera) {
    return {
      estado: "error",
      mensaje: `No tenemos registrada la carrera «${metadata.carrera}».`
    };
  }

  const [cuatrimestre] = await db
    .select({ codigo: schema.cuatrimestre.codigo })
    .from(schema.cuatrimestre)
    .where(
      and(
        eq(schema.cuatrimestre.numero, metadata.cuatrimestre.numero),
        eq(schema.cuatrimestre.anio, metadata.cuatrimestre.anio)
      )
    )
    .limit(1);

  if (!cuatrimestre) {
    return {
      estado: "error",
      mensaje: `Todavía no habilitamos el ${formatearCuatrimestre(metadata.cuatrimestre)}.`
    };
  }

  const { numero, anio } = metadata.cuatrimestre;
  const existentes = await Promise.all(
    [schema.ofertaComisiones, schema.ofertaComisionesRaw].map((tabla) =>
      db
        .select({ codigo: tabla.codigoCuatrimestre })
        .from(tabla)
        .innerJoin(schema.cuatrimestre, eq(schema.cuatrimestre.codigo, tabla.codigoCuatrimestre))
        .where(
          and(
            eq(tabla.codigoCarrera, carrera.codigo),
            sql`(${schema.cuatrimestre.anio}, ${schema.cuatrimestre.numero}) >= (${anio}, ${numero})`
          )
        )
        .limit(1)
    )
  );

  const yaExiste = existentes.some((filas) => filas.length > 0);

  if (yaExiste) {
    return {
      estado: "error",
      mensaje: `Ya tenemos la oferta del ${formatearCuatrimestre(metadata.cuatrimestre)} (o una más nueva) para ${carrera.nombre}.`
    };
  }

  try {
    await db.insert(schema.ofertaComisionesRaw).values({
      codigoCarrera: carrera.codigo,
      codigoCuatrimestre: cuatrimestre.codigo,
      contenido
    });
  } catch (error) {
    log.error(
      { codigoCarrera: carrera.codigo, codigoCuatrimestre: cuatrimestre.codigo, err: error },
      "Error al guardar la oferta."
    );

    return {
      estado: "error",
      mensaje: "No pudimos guardar la oferta. Probá de nuevo más tarde."
    };
  }

  log.info(
    { codigoCarrera: carrera.codigo, codigoCuatrimestre: cuatrimestre.codigo },
    "Oferta guardada."
  );

  updateTag(tags.ofertas);

  return {
    estado: "enviada",
    carrera: carrera.nombre,
    cuatrimestre: metadata.cuatrimestre
  };
}
