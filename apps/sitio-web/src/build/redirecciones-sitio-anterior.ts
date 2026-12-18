import type { NextConfig } from "next";
import { createDb, schema } from "@fiuba-reviews/db";

type Redireccion = Awaited<ReturnType<NonNullable<NextConfig["redirects"]>>>[number];

export async function obtenerRedireccionesSitioAnterior(
  databaseUrl: string
): Promise<Redireccion[]> {
  const db = createDb(databaseUrl);

  try {
    const materias = await db
      .select({ codigo: schema.materiaVigente.codigo })
      .from(schema.materiaVigente);

    /* Los códigos van dentro de una regex de `path-to-regexp`, así que se descartan los raros. */
    const codigos = materias.map(({ codigo }) => codigo).filter((c) => /^[A-Z0-9]+$/.test(c));

    if (codigos.length === 0) {return [];}

    return [
      {
        source: `/materia/:codigo(${codigos.join("|")})/:resto*`,
        destination: "/materias/:codigo",
        statusCode: 301
      }
    ];
  } finally {
    await db.$client.end();
  }
}
