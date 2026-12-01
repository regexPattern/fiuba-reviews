import { z } from "zod";
import { normalizarNombre } from "./nombres";

export const MAX_COMENTARIOS_RECIENTES = 3;
export const MAX_MENCIONES = 5;
/** Las palabras más cortas (`de`, `la`) aparecen en cualquier comentario. */
const MIN_LARGO_PALABRA = 3;

export const SchemaPedidoContexto = z.object({
  nombreSiu: z.string(),
  codigos: z.array(z.guid()).min(1).max(20)
});

export type PedidoContexto = z.infer<typeof SchemaPedidoContexto>;

export type ComentarioContexto = {
  contenido: string;
  cuatrimestre: string;
};

export type ContextoDocente = {
  codigo: string;
  nombre: string;
  nombreSiu: string | null;
  materia: { codigo: string; nombre: string };
  resumen: string | null;
  cantidadComentarios: number;
  cantidadCalificaciones: number;
  promedio: number | null;
  /** Docentes con los que compartió alguna cátedra. */
  companeros: string[];
  recientes: ComentarioContexto[];
  /** Comentarios que nombran una palabra del SIU que no está en el nombre del docente. */
  menciones: (ComentarioContexto & { palabras: string[] })[];
};

function palabras(texto: string) {
  return normalizarNombre(texto)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((p) => p.length >= MIN_LARGO_PALABRA);
}

/**
 * Devuelve los comentarios que mencionan alguna palabra del nombre del SIU que el docente de la
 * base no tiene. Muchos docentes están cargados solo con el apellido, así que un nombre de pila
 * citado en un comentario es la mejor pista de que se trata de la misma persona.
 */
export function buscarMenciones(
  nombreSiu: string,
  nombre: string,
  comentarios: ComentarioContexto[]
): ContextoDocente["menciones"] {
  const conocidas = new Set(palabras(nombre));
  const buscadas = new Set(palabras(nombreSiu).filter((p) => !conocidas.has(p)));
  if (!buscadas.size) return [];
  return comentarios.flatMap((comentario) => {
    const encontradas = [...new Set(palabras(comentario.contenido))].filter((p) => buscadas.has(p));
    return encontradas.length ? [{ ...comentario, palabras: encontradas }] : [];
  });
}
