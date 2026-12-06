import "server-only";
import type { Asistente } from "@/lib/puntuacion";
import OpenAI from "openai";
import { env } from "@/env";
import { logger } from "@/server/logger";

const log = logger.child({ scope: "asistente" });

const CONTEXTO = `Hay que decidir si un docente que figura en la oferta de comisiones del SIU de la FIUBA es la misma persona que un docente ya cargado en la base de un sitio de reseñas de docentes.

- Los nombres del SIU vienen como "APELLIDOS NOMBRES".
- Los docentes de la base se cargaron a mano hace años: muchos tienen solo el apellido y algunos tienen errores de tipeo o letras mal codificadas.
- El "nombre en el SIU viejo" de un docente de la base, si lo tiene, puede estar recortado a 25 caracteres o tener solo el primer nombre. También puede venir de un error del SIU que perdió letras del apellido ("ER" por "GRÖER").
- Los candidatos pueden venir de la materia o de sus equivalencias del plan anterior, que suelen tener el mismo plantel. La materia de la que viene un docente de la base no es una señal a favor ni en contra.
- Que un docente de la base tenga solo el apellido no es una señal en contra: si el apellido coincide y ningún otro docente del SIU de la materia lo comparte, lo más probable es que sea la misma persona.
- Si en la materia hay varios docentes del SIU con el mismo apellido, un docente de la base con solo ese apellido no alcanza para saber a cuál corresponde.
- Los alumnos suelen nombrar a los docentes por el nombre de pila o un diminutivo (Fer, Gabi, Ale). Si en comentarios sobre el docente de la base aparece un nombre o diminutivo que coincide con el del SIU, es una buena señal de que es la misma persona.
- Las cátedras suelen mantener el plantel entre cuatrimestres. Si el docente de la base compartía cátedra con docentes que hoy están en la misma cátedra que el del SIU, es una buena señal de que es la misma persona. Que no haya colegas en común no descarta nada, porque los planteles de la base pueden estar incompletos.`;

/** Cita los comentarios sobre el docente de la base que nombran algo del nombre del SIU. */
function describirMenciones(menciones: string[]) {
  if (!menciones.length) return "";
  return `, sobre quien los alumnos comentaron ${menciones.map((m) => JSON.stringify(m)).join(", ")}`;
}

/** Describe con quiénes de la cátedra actual del docente del SIU ya estaba el de la base. */
function describirColegas(colegas: string[]) {
  if (!colegas.length) return "";
  const nombres = colegas.map((c) => `"${c}"`).join(", ");
  return `, que en la base compartía cátedra con ${nombres}, que hoy están en la misma cátedra que el del SIU`;
}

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
        instructions: [
          `¿El docente del SIU "${nombreSiu}"${rolesSiu.length ? ` (${rolesSiu.join(", ")})` : ""}`,
          `es la misma persona que el docente de la base "${candidato.nombre}"`,
          candidato.nombreSiu ? `(nombre en el SIU viejo: "${candidato.nombreSiu}")` : ""
        ]
          .filter(Boolean)
          .join(" ")
          .concat(describirColegas(candidato.colegas), describirMenciones(candidato.menciones), "?")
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
