import { z } from "zod";
import { normalizarNombre } from "@/model/nombres";

const MAX_COMENTARIOS_RECIENTES = 3;
/** Comentarios que lo nombran que se le pasan a la Decisions API, para acotar el pedido. */
const MAX_MENCIONES = 3;
const MAX_LARGO_MENCION = 300;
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
 * Indica si una palabra de un comentario es un diminutivo de una del nombre (`Fer` de `FERNANDO`).
 * Se exige la mayúscula para no confundir palabras comunes con el comienzo de un nombre.
 */
function esDiminutivo(original: string, normalizada: string, buscada: string) {
  const inicial = original.charAt(0);
  return (
    inicial !== inicial.toLocaleLowerCase("es") &&
    normalizada.length < buscada.length &&
    buscada.startsWith(normalizada)
  );
}

/**
 * Devuelve los comentarios que mencionan alguna palabra del nombre del SIU que el docente de la
 * base no tiene, entera o como diminutivo. Muchos docentes están cargados solo con el apellido,
 * así que un nombre de pila citado en un comentario es la mejor pista de que se trata de la misma
 * persona.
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
    const encontradas = new Set<string>();
    for (const original of comentario.contenido.split(/[^\p{L}\p{N}]+/u)) {
      const normalizada = normalizarNombre(original);
      if (normalizada.length < MIN_LARGO_PALABRA) continue;
      if (
        buscadas.has(normalizada) ||
        [...buscadas].some((b) => esDiminutivo(original, normalizada, b))
      ) {
        encontradas.add(normalizada);
      }
    }
    return encontradas.size ? [{ ...comentario, palabras: [...encontradas] }] : [];
  });
}

/** Devuelve el texto de las primeras menciones, recortado, para pasárselo a la Decisions API. */
export function resumirMenciones(
  nombreSiu: string,
  nombre: string,
  comentarios: { contenido: string }[]
) {
  return buscarMenciones(nombreSiu, nombre, comentarios)
    .slice(0, MAX_MENCIONES)
    .map(({ contenido }) =>
      contenido.length > MAX_LARGO_MENCION ? `${contenido.slice(0, MAX_LARGO_MENCION)}…` : contenido
    );
}

/**
 * Selecciona las menciones y luego hasta tres comentarios más de la lista ordenada por recencia.
 */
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
