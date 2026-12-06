import type { MateriaEnRevision } from "./docentes";
import { z } from "zod";
import { DOCENTE_NUEVO } from "./puntuacion";

const SchemaProgreso = z.object({
  confirmacion: z
    .object({
      decisiones: z.array(
        z.discriminatedUnion("accion", [
          z.object({ codigo: z.string(), accion: z.enum(["alta", "omitir"]) }),
          z.object({ codigo: z.string(), accion: z.literal("vincular"), de: z.string() })
        ])
      ),
      apartarConflictos: z.boolean()
    })
    .optional(),
  /** Elección para cada nombre del SIU, por código de materia. */
  elegidos: z.record(z.string(), z.record(z.string(), z.string())).default({}),
  /** Elección para la que se confirmó pasar lo del vínculo anterior, por materia y nombre del SIU. */
  reasignaciones: z.record(z.string(), z.record(z.string(), z.string())).default({}),
  /** Apellidos y nombres de los docentes nuevos, por nombre del SIU. */
  nombres: z
    .record(
      z.string(),
      z.object({
        nombre: z.object({ nombres: z.string(), apellidos: z.string() }),
        esRevisable: z.boolean()
      })
    )
    .default({}),
  probabilidades: z.record(z.string(), z.record(z.string(), z.number().nullable())).default({})
});

/** Revisión en curso, guardada para retomarla si se recarga la página. */
export type Progreso = z.infer<typeof SchemaProgreso>;

/** Devuelve el progreso guardado, o uno vacío si no hay o no se puede leer. */
export function leerProgreso(texto: string | null): Progreso {
  try {
    const datos = SchemaProgreso.safeParse(JSON.parse(texto ?? "{}"));
    if (datos.success) return datos.data;
  } catch {}
  return { elegidos: {}, reasignaciones: {}, nombres: {}, probabilidades: {} };
}

/**
 * Devuelve las elecciones guardadas que siguen siendo válidas para las materias actuales. La oferta
 * o la base pueden haber cambiado desde que se guardaron, así que se descarta lo que ya no
 * corresponde a un docente pendiente o a uno de sus candidatos, y las elecciones que repiten un
 * docente ya elegido.
 */
export function restaurarElegidos(
  materias: MateriaEnRevision[],
  elegidos: Progreso["elegidos"]
): Record<string, Record<string, string>> {
  const restaurados: Record<string, Record<string, string>> = {};
  for (const materia of materias) {
    const guardados = elegidos[materia.codigo] ?? {};
    const usados = new Set(
      materia.docentes.flatMap((d) => (d.estado === "registrado" ? [d.docente.codigo] : []))
    );
    const validos: Record<string, string> = {};
    for (const docente of materia.docentes) {
      const valor = guardados[docente.nombreSiu];
      if (!valor || docente.estado !== "nuevo") continue;
      const esCandidato = docente.candidatos.some((c) => c.codigo === valor);
      if (valor !== DOCENTE_NUEVO && (!esCandidato || usados.has(valor))) continue;
      validos[docente.nombreSiu] = valor;
      usados.add(valor);
    }
    if (Object.keys(validos).length) restaurados[materia.codigo] = validos;
  }
  return restaurados;
}

/**
 * Devuelve las reasignaciones que siguen valiendo: las confirmadas para la elección que sigue
 * vigente. Si después se elige otro docente, la reasignación se descarta.
 */
export function filtrarReasignaciones(
  elegidos: Record<string, Record<string, string>>,
  reasignaciones: Progreso["reasignaciones"]
): Record<string, Record<string, string>> {
  return Object.fromEntries(
    Object.entries(reasignaciones).flatMap(([codigo, porNombre]) => {
      const vigentes = Object.entries(porNombre).filter(
        ([nombreSiu, valor]) => elegidos[codigo]?.[nombreSiu] === valor
      );
      return vigentes.length ? [[codigo, Object.fromEntries(vigentes)]] : [];
    })
  );
}
