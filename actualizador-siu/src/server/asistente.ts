import "server-only";
import type { Asistente } from "@/lib/puntuacion";
import OpenAI from "openai";
import { env } from "@/env";
import { logger } from "@/server/logger";

const log = logger.child({ scope: "asistente" });

const CONTEXTO = `Compará cada docente del SIU (APELLIDOS NOMBRES) con el candidato de la base.
El nombre de la base puede ser solo un apellido. Contrastalo con los demás docentes de la materia para distinguir homónimos.
El nombreSiu del candidato es histórico: puede estar truncado, mal escrito o vinculado a otra persona. No lo tomes como prueba.
Los colegas en común y las menciones en reseñas pueden ayudar. La materia y sus equivalencias suelen compartir docentes.`;

/** Devuelve una función que puntúa los pares con la Decisions API, o `null` si falta la clave. */
export function crearAsistente(): Asistente | null {
  if (!env.OPENAI_API_KEY) return null;
  const client = new OpenAI({ apiKey: env.OPENAI_API_KEY });

  return async ({ materia, docentesSiu, pares }) => {
    const decision = await client.decisions.create({
      model: "gpt-6-luna",
      input: [
        {
          role: "user",
          content: [
            { type: "input_text", text: CONTEXTO },
            {
              type: "input_json",
              data: { materia: `${materia.codigo} ${materia.nombre}`, docentesSiu }
            }
          ]
        }
      ],
      questions: pares.map(({ nombreSiu, rolesSiu, candidato }, i) => ({
        type: "predicate" as const,
        name: `par_${i}`,
        instructions: `¿Son la misma persona? ${JSON.stringify({ nombreSiu, rolesSiu, candidato })}`
      }))
    });
    log.debug(
      { materia: materia.codigo, pares: pares.length, usage: decision.usage },
      "Pares de docentes puntuados."
    );
    return decision.answers.map((respuesta) =>
      respuesta.type === "predicate" ? respuesta.probability : null
    );
  };
}
