import { and, asc, eq, isNull, lt, or } from "drizzle-orm";
import { calcularVolumen, debeResumirse } from "@/lib/resumen-comentarios";
import { type Db, schema } from "@fiuba-reviews/db";

export type GenerarResumen = (entrada: {
  nombreDocente: string;
  comentarios: string[];
}) => Promise<string>;

export type ResultadoResumen = "generado" | "sin cambios" | "descartado";

export async function actualizarResumenDocente(
  db: Db,
  codigoDocente: string,
  generarResumen: GenerarResumen
): Promise<ResultadoResumen> {
  const d = schema.docente;
  const c = schema.comentario;

  const [docente] = await db
    .select({ nombre: d.nombre, volumenUltimoResumen: d.volumenUltimoResumen })
    .from(d)
    .where(eq(d.codigo, codigoDocente))
    .limit(1);

  if (!docente) {
    return "sin cambios";
  }

  const comentarios = (
    await db
      .select({ contenido: c.contenido })
      .from(c)
      .where(eq(c.codigoDocente, codigoDocente))
      .orderBy(asc(c.fechaCreacion), asc(c.codigo))
  ).map(({ contenido }) => contenido);

  const volumen = calcularVolumen(comentarios.map((contenido) => contenido.length));

  if (!debeResumirse({ volumen, volumenUltimoResumen: docente.volumenUltimoResumen })) {
    return "sin cambios";
  }

  const resumen = await generarResumen({ nombreDocente: docente.nombre, comentarios });

  const actualizados = await db
    .update(d)
    .set({ resumenComentarios: resumen, volumenUltimoResumen: volumen })
    .where(
      and(
        eq(d.codigo, codigoDocente),
        or(isNull(d.volumenUltimoResumen), lt(d.volumenUltimoResumen, volumen))
      )
    )
    .returning({ codigo: d.codigo });

  return actualizados.length > 0 ? "generado" : "descartado";
}
