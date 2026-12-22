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

function palabrasParaResumen(nombreSiu: string, nombreCorto: string) {
  const conocidas = new Set(palabras(nombreCorto));
  return new Set(palabras(nombreSiu).filter((p) => !conocidas.has(p)));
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

function segmentarComentario(
  contenido: string,
  buscadas: Set<string>
): { esMencion: boolean; segmentos: SegmentoComentario[] } {
  if (!buscadas.size) {
    return {
      esMencion: false,
      segmentos: contenido ? [{ texto: contenido, resaltado: false }] : []
    };
  }
  let esMencion = false;
  const segmentos: SegmentoComentario[] = [];
  const partes = contenido.split(/([\p{L}\p{N}]+)/u);
  for (let i = 0; i < partes.length; i++) {
    const texto = partes[i];
    if (!texto) {
      continue;
    }
    const resaltado = i % 2 === 1 && coincidePalabra(texto, buscadas);
    if (resaltado) {
      esMencion = true;
    }
    const anterior = segmentos.at(-1);
    if (anterior && anterior.resaltado === resaltado) {
      anterior.texto += texto;
    } else {
      segmentos.push({ texto, resaltado });
    }
  }
  return { esMencion, segmentos };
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

export function resumirMenciones(
  nombreSiu: string,
  nombreCorto: string,
  comentarios: { contenido: string }[]
) {
  const buscadas = palabrasParaResumen(nombreSiu, nombreCorto);
  if (!buscadas.size) {
    return [];
  }
  const resumen: string[] = [];
  for (const { contenido } of comentarios) {
    if (!segmentarComentario(contenido, buscadas).esMencion) {
      continue;
    }
    resumen.push(
      contenido.length > MAX_LARGO_MENCION ? `${contenido.slice(0, MAX_LARGO_MENCION)}…` : contenido
    );
    if (resumen.length === MAX_MENCIONES) {
      break;
    }
  }
  return resumen;
}
