import { z } from "zod";
import { normalizarNombre } from "./nombres";

const MAX_COMENTARIOS_RECIENTES = 3;
/** Las palabras más cortas (`de`, `la`) aparecen en cualquier comentario. */
const MIN_LARGO_PALABRA = 3;

export const SchemaPedidoContexto = z.object({
  nombreSiu: z.string(),
  codigos: z.array(z.guid()).min(1).max(20)
});

export type PedidoContexto = z.infer<typeof SchemaPedidoContexto>;

export type ComentarioContexto = {
  codigo: number;
  contenido: string;
  cuatrimestre: string;
};

export type ContextoDocente = {
  codigo: string;
  nombre: string;
  nombreSiu: string | null;
  materia: { codigo: string; nombre: string };
  cantidadComentarios: number;
  comentarios: (ComentarioContexto & { palabras: string[] })[];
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
export function buscarMenciones<T extends { contenido: string }>(
  nombreSiu: string,
  nombre: string,
  comentarios: T[]
): (T & { palabras: string[] })[] {
  const conocidas = new Set(palabras(nombre));
  const buscadas = new Set(palabras(nombreSiu).filter((p) => !conocidas.has(p)));
  if (!buscadas.size) return [];
  return comentarios.flatMap((comentario) => {
    const encontradas = [...new Set(palabras(comentario.contenido))].filter((p) => buscadas.has(p));
    return encontradas.length ? [{ ...comentario, palabras: encontradas }] : [];
  });
}

/** Selecciona las menciones y luego hasta tres comentarios más de la lista ordenada por recencia. */
export function seleccionarComentarios(
  nombreSiu: string,
  nombre: string,
  comentarios: ComentarioContexto[]
) {
  const menciones = buscarMenciones(nombreSiu, nombre, comentarios);
  const incluidos = new Set(menciones.map((m) => m.codigo));
  const recientes = comentarios
    .filter((c) => !incluidos.has(c.codigo))
    .slice(0, MAX_COMENTARIOS_RECIENTES);
  return [...menciones, ...recientes.map((c) => ({ ...c, palabras: [] }))];
}
