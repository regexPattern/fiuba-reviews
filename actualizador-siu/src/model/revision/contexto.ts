import { z } from "zod";
import { buscarMenciones } from "@/model/menciones";

const MAX_COMENTARIOS_RECIENTES = 3;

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
