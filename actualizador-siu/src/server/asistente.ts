import "server-only";
import type { NombreGenerado } from "@/model/aplicacion/aplicacion";
import type { DecisorPartes, Formateador } from "@/model/revision/nombres-generados";
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { env } from "@/env";
import { MAX_PREGUNTAS, type Asistente } from "@/model/revision/puntuacion";
import { logger } from "./logger";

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

const CONTEXTO_PARTES = `Cada nombre viene del SIU de la FIUBA (Universidad de Buenos Aires) con el formato APELLIDOS NOMBRES, en mayúsculas y a veces sin acentos.
De cada docente se guarda un nombre representativo, el que usarían los alumnos para nombrarlo: un apellido y un nombre.
El apellido es el primero, con sus partículas (DI IORIO, DE LA FUENTE) o completo si es compuesto y se usa entero. Si tiene dos apellidos (paterno y materno), va solo el primero.
El nombre es el primero, salvo que forme un nombre compuesto que se usa entero (MARIA JOSE, JUAN PABLO, MARIA DE LOS ANGELES).`;

/** Devuelve una función que elige el apellido y el nombre representativos con la Decisions API. */
export function crearDecisorPartes(): DecisorPartes {
  const client = new OpenAI({ apiKey: env.OPENAI_API_KEY });
  // Cada nombre lleva dos preguntas.
  const porTanda = Math.floor(MAX_PREGUNTAS / 2);
  return async (pedidos) => {
    const probabilidades: ({ apellidos: number[]; nombres: number[] } | null)[] = [];
    for (let i = 0; i < pedidos.length; i += porTanda) {
      const tanda = pedidos.slice(i, i + porTanda);
      const decision = await client.decisions.create({
        model: "gpt-6-luna",
        input: [{ role: "user", content: [{ type: "input_text", text: CONTEXTO_PARTES }] }],
        questions: tanda.flatMap(({ nombreSiu, apellidos, nombres }, j) => [
          {
            type: "choice" as const,
            name: `apellido_${j}`,
            instructions: `¿Cuál es el apellido representativo de ${nombreSiu}?`,
            choices: apellidos.map((value) => ({ value }))
          },
          {
            type: "choice" as const,
            name: `nombre_${j}`,
            instructions: `¿Cuál es el nombre representativo de ${nombreSiu}?`,
            choices: nombres.map((value) => ({ value }))
          }
        ])
      });
      log.debug(
        { nombres: tanda.length, usage: decision.usage },
        "Nombres representativos decididos."
      );
      const respuestas = new Map(decision.answers.map((r) => [r.name, r]));
      tanda.forEach(({ apellidos, nombres }, j) => {
        const apellido = respuestas.get(`apellido_${j}`);
        const nombre = respuestas.get(`nombre_${j}`);
        if (apellido?.type !== "choice" || nombre?.type !== "choice") {
          probabilidades.push(null);
          return;
        }
        const segun = (opciones: string[], respuesta: typeof apellido) => {
          const porValor = new Map(respuesta.probabilities.map((p) => [p.value, p.probability]));
          return opciones.map((o) => porValor.get(o) ?? 0);
        };
        probabilidades.push({
          apellidos: segun(apellidos, apellido),
          nombres: segun(nombres, nombre)
        });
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
No cambies, agregues ni quites letras ni palabras, y respetá qué parte es el apellido y qué parte el nombre. Devolvé los nombres en el mismo orden.`;

/** Devuelve una función que pone mayúsculas y acentos a los nombres con la Responses API. */
export function crearFormateador(): Formateador {
  const client = new OpenAI({ apiKey: env.OPENAI_API_KEY });
  return async (partes) => {
    const formateados: (NombreGenerado | null)[] = [];
    for (let i = 0; i < partes.length; i += MAX_NOMBRES_POR_FORMATO) {
      const tanda = partes.slice(i, i + MAX_NOMBRES_POR_FORMATO);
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
