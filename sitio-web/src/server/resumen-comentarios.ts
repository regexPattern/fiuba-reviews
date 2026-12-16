import { and, asc, eq, isNull, lt, or } from "drizzle-orm";
import { calcularVolumen, debeResumirse } from "@/lib/resumen-comentarios";
import { type Db, schema } from "@fiuba-reviews/db";

export type GenerarResumen = (entrada: {
  nombreDocente: string;
  comentarios: string[];
}) => Promise<string>;

/**
 * `descartado` indica que se generó un resumen pero, mientras tanto, otra ejecución guardó uno que
 * abarca al menos el mismo volumen.
 */
export type ResultadoResumen = "generado" | "sin cambios" | "descartado";

/** Genera o regenera el resumen de comentarios de un docente, si la heurística lo pide. */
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

  /*
   * Si entran dos comentarios seguidos, las dos generaciones pueden terminar en cualquier orden.
   * Solo se guarda un resumen si abarca más volumen que el guardado, para no pisar uno más nuevo.
   */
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
