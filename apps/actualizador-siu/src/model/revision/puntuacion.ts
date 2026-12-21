import type { DocenteEmparejado } from "@/model/docentes";
import type { MateriaListada } from "@/model/ofertas";
import { z } from "zod";

const SchemaCandidato = z.object({
  codigo: z.string(),
  nombre: z.string(),
  nombreSiu: z.string().nullable(),
  codigoMateria: z.string(),
  colegas: z.array(z.string()).default([]),
  menciones: z.array(z.string()).default([])
});

export const SchemaPedidoPuntuacion = z.object({
  materia: z.object({ codigo: z.string(), nombre: z.string() }),
  docentesSiu: z.array(z.string()),
  pares: z
    .array(
      z.object({
        nombreSiu: z.string(),
        rolesSiu: z.array(z.string()),
        candidato: SchemaCandidato
      })
    )
    .min(1)
});

export type PedidoPuntuacion = z.infer<typeof SchemaPedidoPuntuacion>;

export type Probabilidades = Record<string, number | null>;

export type Asistente = (pedido: PedidoPuntuacion) => Promise<(number | null)[]>;

export function clavePar(nombreSiu: string, codigoDocente: string) {
  return `${nombreSiu}\n${codigoDocente}`;
}

export function armarPedido(
  materia: Pick<MateriaListada, "codigo" | "nombre" | "catedras"> & {
    docentes: DocenteEmparejado[];
  }
): PedidoPuntuacion | null {
  const pares = materia.docentes.flatMap((d) =>
    d.estado === "nuevo"
      ? d.candidatos.map(
          ({ codigo, nombre, nombreSiu, codigoMateria, colegas = [], menciones = [] }) => ({
            nombreSiu: d.nombreSiu,
            rolesSiu: d.rolesSiu,
            candidato: { codigo, nombre, nombreSiu, codigoMateria, colegas, menciones }
          })
        )
      : []
  );
  if (!pares.length) {
    return null;
  }
  return {
    materia: { codigo: materia.codigo, nombre: materia.nombre },
    docentesSiu: [...new Set(materia.catedras.flatMap((c) => c.docentes.map((d) => d.nombre)))],
    pares
  };
}

export async function puntuarPares(
  pedido: PedidoPuntuacion,
  asistente: Asistente
): Promise<Probabilidades> {
  const respuestas = await asistente(pedido);
  const probabilidades: Probabilidades = {};
  pedido.pares.forEach((par, i) => {
    probabilidades[clavePar(par.nombreSiu, par.candidato.codigo)] = respuestas[i] ?? null;
  });
  return probabilidades;
}
