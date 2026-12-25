import { z } from "zod";
import { CONECTORES_APELLIDOS, normalizarNombre } from "./nombres";

const MAX_MENCIONES = 3;
const MAX_LARGO_MENCION = 300;
const MAX_COMENTARIOS_RECIENTES = 3;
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

export type SegmentoComentario = {
  texto: string;
  resaltado: boolean;
};

export type ComentarioSeleccionado = {
  codigo: number;
  cuatrimestre: string;
  segmentos: SegmentoComentario[];
};

export type ContextoDocente = {
  codigo: string;
  nombre: string;
  nombreSiu: string | null;
  materia: { codigo: string; nombre: string };
  cantidadComentarios: number;
  comentarios: {
    menciones: ComentarioSeleccionado[];
    otros: ComentarioSeleccionado[];
  };
};

function palabras(texto: string) {
  return normalizarNombre(texto)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((p) => p.length >= MIN_LARGO_PALABRA && !CONECTORES_APELLIDOS.has(p));
}

function esDiminutivo(original: string, normalizada: string, buscada: string) {
  const inicial = original.charAt(0);
  return (
    inicial !== inicial.toLocaleLowerCase("es") &&
    normalizada.length < buscada.length &&
    buscada.startsWith(normalizada)
  );
}

function coincidePalabra(original: string, buscadas: Set<string>) {
  const normalizada = normalizarNombre(original);
  if (normalizada.length < MIN_LARGO_PALABRA) {
    return false;
  }
  if (buscadas.has(normalizada)) {
    return true;
  }
  for (const buscada of buscadas) {
    if (esDiminutivo(original, normalizada, buscada)) {
      return true;
    }
  }
  return false;
}

function* buscarMenciones(contenido: string, buscadas: Set<string>) {
  if (!buscadas.size) {
    return;
  }
  for (const palabra of contenido.matchAll(/[\p{L}\p{N}]+/gu)) {
    if (coincidePalabra(palabra[0], buscadas)) {
      yield palabra;
    }
  }
}

function segmentarComentario(contenido: string, buscadas: Set<string>) {
  const segmentos: SegmentoComentario[] = [];
  let desde = 0;
  for (const mencion of buscarMenciones(contenido, buscadas)) {
    if (desde < mencion.index) {
      segmentos.push({ texto: contenido.slice(desde, mencion.index), resaltado: false });
    }
    segmentos.push({ texto: mencion[0], resaltado: true });
    desde = mencion.index + mencion[0].length;
  }
  if (desde < contenido.length) {
    segmentos.push({ texto: contenido.slice(desde), resaltado: false });
  }
  return { esMencion: desde > 0, segmentos };
}

export function seleccionarComentarios(nombreSiu: string, comentarios: ComentarioContexto[]) {
  const buscadas = new Set(palabras(nombreSiu));
  const menciones: ComentarioSeleccionado[] = [];
  const otros: ComentarioSeleccionado[] = [];
  for (const { codigo, contenido, cuatrimestre } of comentarios) {
    const { esMencion, segmentos } = segmentarComentario(contenido, buscadas);
    if (esMencion) {
      menciones.push({ codigo, cuatrimestre, segmentos });
    } else if (otros.length < MAX_COMENTARIOS_RECIENTES) {
      otros.push({ codigo, cuatrimestre, segmentos });
    }
  }
  return { menciones, otros };
}

function recortarMencion(contenido: string, posicion: number) {
  if (contenido.length <= MAX_LARGO_MENCION) {
    return contenido;
  }
  const inicio = Math.max(
    0,
    Math.min(posicion - MAX_LARGO_MENCION / 2, contenido.length - MAX_LARGO_MENCION)
  );
  const fin = inicio + MAX_LARGO_MENCION;
  return `${inicio ? "…" : ""}${contenido.slice(inicio, fin)}${fin < contenido.length ? "…" : ""}`;
}

export function resumirMenciones(
  nombreSiu: string,
  nombreCorto: string | null,
  comentarios: { contenido: string }[]
) {
  const buscadas = new Set(palabras(nombreSiu));
  if (nombreCorto) {
    for (const palabra of palabras(nombreCorto)) {
      buscadas.delete(palabra);
    }
  }
  if (!buscadas.size) {
    return [];
  }
  const resumen: string[] = [];
  for (const { contenido } of comentarios) {
    const primera = buscarMenciones(contenido, buscadas).next().value;
    if (!primera) {
      continue;
    }
    resumen.push(recortarMencion(contenido, primera.index));
    if (resumen.length === MAX_MENCIONES) {
      break;
    }
  }
  return resumen;
}
