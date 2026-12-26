import type { DocenteEmparejado, DocenteNuevo } from "@/model/docentes";
import type { Deduccion, OfertaMateria } from "@/model/ofertas";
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

/** Por nombre SIU, la probabilidad de cada uno de los candidatos que se puntuaron. */
export type Puntuaciones = Readonly<Record<string, Readonly<Record<string, number | undefined>>>>;

export type Asistente = (pedido: PedidoPuntuacion) => Promise<(number | null)[]>;

export function clavePar(nombreSiu: string, codigoDocente: string) {
  return `${nombreSiu}\n${codigoDocente}`;
}

export function armarPedido(
  materia: Pick<OfertaMateria, "codigo" | "nombre"> &
    Pick<Deduccion, "catedras"> & { docentes: DocenteEmparejado[] }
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

export function leerPuntuaciones(
  docentes: DocenteNuevo[],
  probabilidades: Probabilidades
): Puntuaciones {
  return Object.fromEntries(
    docentes.map(({ nombreSiu, candidatos }) => [
      nombreSiu,
      Object.fromEntries(
        candidatos.map(({ codigo }) => {
          const valor = probabilidades[clavePar(nombreSiu, codigo)];
          return [codigo, valor != null && valor >= 0 && valor <= 1 ? valor : undefined];
        })
      )
    ])
  );
}

export function anotarPuntuaciones(
  docentes: DocenteEmparejado[],
  puntuaciones: Puntuaciones
): DocenteEmparejado[] {
  return docentes.map((docente) => {
    if (docente.estado === "registrado") {
      return docente;
    }
    const puntuacion = puntuaciones[docente.nombreSiu];
    const candidatos = docente.candidatos.map((c) => ({
      ...c,
      probabilidad: puntuacion?.[c.codigo]
    }));
    const estaPuntuado = puntuacion && candidatos.every((c) => c.probabilidad !== undefined);
    return {
      ...docente,
      candidatos,
      probabilidadNuevo: estaPuntuado
        ? 1 - Math.max(0, ...candidatos.map((c) => c.probabilidad ?? 0))
        : undefined
    };
  });
}
