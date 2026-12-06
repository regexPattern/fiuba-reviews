import "server-only";
import type { NombreGenerado } from "@/lib/aplicacion";
import type { DecisorCortes, Formateador } from "@/lib/nombres-generados";
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { env } from "@/env";
import { MAX_PREGUNTAS, type Asistente } from "@/lib/puntuacion";
import { logger } from "@/server/logger";

const log = logger.child({ scope: "asistente" });

const CONTEXTO = `Compará cada docente del SIU (APELLIDOS NOMBRES) con el candidato de la base.
El nombre de la base puede ser solo un apellido. Contrastalo con los demás docentes de la materia para distinguir homónimos.
El nombreSiu del candidato es histórico: puede estar truncado, mal escrito o vinculado a otra persona. No lo tomes como prueba.
Los colegas en común y las menciones en reseñas pueden ayudar. La materia y sus equivalencias suelen compartir docentes.`;

/** Devuelve una función que puntúa los pares con la Decisions API. */
export function crearAsistente(): Asistente {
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

const CONTEXTO_CORTE = `Cada nombre viene del SIU de la FIUBA (Universidad de Buenos Aires) con el formato APELLIDOS NOMBRES, en mayúsculas y a veces sin acentos.
Elegí dónde terminan los apellidos y empiezan los nombres. Puede haber apellidos compuestos o con partículas (DI IORIO, DE LA FUENTE) y varios nombres.`;

/** Devuelve una función que elige el corte de cada nombre del SIU con la Decisions API. */
export function crearDecisorCortes(): DecisorCortes {
  const client = new OpenAI({ apiKey: env.OPENAI_API_KEY });
  return async (pedidos) => {
    const probabilidades: (number[] | null)[] = [];
    for (let i = 0; i < pedidos.length; i += MAX_PREGUNTAS) {
      const tanda = pedidos.slice(i, i + MAX_PREGUNTAS);
      const decision = await client.decisions.create({
        model: "gpt-6-luna",
        input: [{ role: "user", content: [{ type: "input_text", text: CONTEXTO_CORTE }] }],
        questions: tanda.map(({ nombreSiu, cortes }, j) => ({
          type: "choice" as const,
          name: `nombre_${j}`,
          instructions: `¿Cuáles son los apellidos de ${nombreSiu}?`,
          choices: cortes.map((c) => ({
            value: c.apellidos,
            description: `Apellidos: ${c.apellidos}. Nombres: ${c.nombres}.`
          }))
        }))
      });
      log.debug({ nombres: tanda.length, usage: decision.usage }, "Cortes de nombres decididos.");
      tanda.forEach(({ cortes }, j) => {
        const respuesta = decision.answers[j];
        if (respuesta?.type !== "choice") {
          probabilidades.push(null);
          return;
        }
        const porValor = new Map(respuesta.probabilities.map((p) => [p.value, p.probability]));
        probabilidades.push(cortes.map((c) => porValor.get(c.apellidos) ?? 0));
      });
    }
    return probabilidades;
  };
}

const MAX_NOMBRES_POR_FORMATO = 100;
const SchemaFormato = z.object({
  nombres: z.array(z.object({ apellidos: z.string(), nombres: z.string() }))
});
const INSTRUCCIONES_FORMATO = `Formateá cada nombre de docente argentino como se escribe normalmente: mayúscula inicial, partículas en minúscula salvo al principio (Di Iorio, Fernández de la Fuente) y con los acentos que correspondan (Pérez, María, Martín).
No cambies, agregues ni quites letras ni palabras, y respetá qué parte son apellidos y qué parte nombres. Devolvé los nombres en el mismo orden.`;

/** Devuelve una función que pone mayúsculas y acentos a los cortes con la Responses API. */
export function crearFormateador(): Formateador {
  const client = new OpenAI({ apiKey: env.OPENAI_API_KEY });
  return async (cortes) => {
    const formateados: (NombreGenerado | null)[] = [];
    for (let i = 0; i < cortes.length; i += MAX_NOMBRES_POR_FORMATO) {
      const tanda = cortes.slice(i, i + MAX_NOMBRES_POR_FORMATO);
      const respuesta = await client.responses.parse({
        model: "gpt-6-luna",
        instructions: INSTRUCCIONES_FORMATO,
        input: JSON.stringify(tanda),
        text: { format: zodTextFormat(SchemaFormato, "nombres") }
      });
      const nombres = respuesta.output_parsed?.nombres ?? [];
      // Si devuelve otra cantidad no se sabe a cuál corresponde cada uno.
      formateados.push(
        ...tanda.map((_, j) => (nombres.length === tanda.length ? nombres[j]! : null))
      );
    }
    return formateados;
  };
}
