import { z } from "zod";
import { normalizarNombre } from "@/model/nombres";

const MAX_COMENTARIOS_RECIENTES = 3;
const MAX_MENCIONES = 3;
const MAX_LARGO_MENCION = 300;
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

function esDiminutivo(original: string, normalizada: string, buscada: string) {
  const inicial = original.charAt(0);
  return (
    inicial !== inicial.toLocaleLowerCase("es") &&
    normalizada.length < buscada.length &&
    buscada.startsWith(normalizada)
  );
}

export function buscarMenciones<T extends { contenido: string }>(
  nombreSiu: string,
  nombre: string,
  comentarios: T[]
): (T & { palabras: string[] })[] {
  const conocidas = new Set(palabras(nombre));
  const buscadas = new Set(palabras(nombreSiu).filter((p) => !conocidas.has(p)));
  if (!buscadas.size) {
    return [];
  }
  return comentarios.flatMap((comentario) => {
    const encontradas = new Set<string>();
    for (const original of comentario.contenido.split(/[^\p{L}\p{N}]+/u)) {
      const normalizada = normalizarNombre(original);
      if (normalizada.length < MIN_LARGO_PALABRA) {
        continue;
      }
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
