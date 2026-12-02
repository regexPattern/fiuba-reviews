import "server-only";
import { and, eq, gte, sql } from "drizzle-orm";
import { db, schema } from "@/server/db";

const { calificacionDolly, comentario, docente } = schema;

/**
 * Vincula `nombreSiu` al docente `a` dentro de su materia. Si ya estaba vinculado a otro docente
 * (`de`), le pasa a `a` las calificaciones y los comentarios que `de` recibió desde su
 * `fechaVinculo`, porque los alumnos lo encontraron en el sitio con el nombre del SIU equivocado.
 *
 * Se mueven en lugar de copiarse por el `unique` de `comentario.codigo_calificacion_dolly`; el
 * resumen de calificaciones lo mantienen los triggers de `calificacion_dolly`. Lo anterior a
 * `fechaVinculo` y lo que no tiene fecha (anterior a febrero de 2026) queda en `de`.
 */
export async function vincularDocente(
  { nombreSiu, de, a }: { nombreSiu: string; de: string | null; a: string },
  conexion: Pick<typeof db, "select" | "update"> = db
) {
  if (de && de !== a) {
    const [anterior] = await conexion
      .select({ fechaVinculo: docente.fechaVinculo })
      .from(docente)
      .where(eq(docente.codigo, de));
    if (anterior?.fechaVinculo) {
      const desde = anterior.fechaVinculo;
      await conexion
        .update(calificacionDolly)
        .set({ codigoDocente: a })
        .where(
          and(eq(calificacionDolly.codigoDocente, de), gte(calificacionDolly.fechaCreacion, desde))
        );
      await conexion
        .update(comentario)
        .set({ codigoDocente: a })
        .where(and(eq(comentario.codigoDocente, de), gte(comentario.fechaCreacion, desde)));
    }
    // Se desvincula antes de vincular por `docente_codigo_materia_nombre_siu_key`.
    await conexion
      .update(docente)
      .set({ nombreSiu: null, fechaVinculo: null })
      .where(eq(docente.codigo, de));
  }
  // Si ya estaba vinculado se conserva la fecha, que es desde donde se movería en otra corrección.
  await conexion
    .update(docente)
    .set({ nombreSiu, fechaVinculo: sql`now()` })
    .where(and(eq(docente.codigo, a), sql`${docente.nombreSiu} IS DISTINCT FROM ${nombreSiu}`));
}
