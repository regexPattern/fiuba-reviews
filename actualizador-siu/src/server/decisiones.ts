import "server-only";
import type { Decidir } from "@/lib/puntuacion";
import OpenAI from "openai";
import { env } from "@/env";
import { logger } from "@/server/logger";

const log = logger.child({ scope: "decisiones" });

const CONTEXTO = `Hay que decidir si un docente que figura en la oferta de comisiones del SIU de la FIUBA es la misma persona que un docente ya cargado en la base de un sitio de reseñas de docentes.

- Los nombres del SIU vienen como "APELLIDOS NOMBRES".
- Los docentes de la base se cargaron a mano hace años: muchos tienen solo el apellido y algunos tienen errores de tipeo o letras mal codificadas.
- El "nombre en el SIU viejo" de un docente de la base, si lo tiene, puede estar recortado a 25 caracteres o tener solo el primer nombre.
- Un docente de otra materia es de una materia equivalente del plan de estudios anterior, que suele tener el mismo plantel.
- Si en la materia hay varios docentes del SIU con el mismo apellido, un docente de la base con solo ese apellido no alcanza para saber a cuál corresponde.`;

/** Devuelve una función que puntúa los pares con la Decisions API, o `null` si falta la clave. */
export function crearDecidir(): Decidir | null {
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
        instructions: [
          `¿El docente del SIU "${nombreSiu}"${rolesSiu.length ? ` (${rolesSiu.join(", ")})` : ""}`,
          `es la misma persona que el docente de la base "${candidato.nombre}"`,
          candidato.nombreSiu ? `(nombre en el SIU viejo: "${candidato.nombreSiu}")` : "",
          candidato.codigoMateria === materia.codigo
            ? "de esta misma materia?"
            : `de la materia ${candidato.codigoMateria}?`
        ]
          .filter(Boolean)
          .join(" ")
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
