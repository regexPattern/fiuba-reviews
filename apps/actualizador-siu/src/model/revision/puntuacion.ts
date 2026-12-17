import { z } from "zod";
import {
  puntuarNombres,
  type Candidato,
  type DocenteEmparejado,
  type MateriaEnRevision
} from "@/model/docentes";

export const DOCENTE_NUEVO = "nuevo";

export const MAX_PREGUNTAS = 400;
const MIN_PUNTAJE_RESPALDADO = 0.6;

export function esRespaldado(candidato: Candidato) {
  return !!candidato.colegas?.length && candidato.puntaje >= MIN_PUNTAJE_RESPALDADO;
}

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
export type Par = PedidoPuntuacion["pares"][number];

export type Probabilidades = Record<string, number | null>;

export type Asistente = (pedido: PedidoPuntuacion) => Promise<(number | null)[]>;

export function clavePar(nombreSiu: string, codigoDocente: string) {
  return `${nombreSiu}\n${codigoDocente}`;
}

export function armarPedido(materia: MateriaEnRevision): PedidoPuntuacion | null {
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
  { pares, ...contexto }: PedidoPuntuacion,
  asistente: Asistente
): Promise<Probabilidades> {
  const probabilidades: Probabilidades = {};
  for (let i = 0; i < pares.length; i += MAX_PREGUNTAS) {
    const tanda = pares.slice(i, i + MAX_PREGUNTAS);
    const respuestas = await asistente({ ...contexto, pares: tanda });
    tanda.forEach((par, j) => {
      probabilidades[clavePar(par.nombreSiu, par.candidato.codigo)] = respuestas[j] ?? null;
    });
  }
  return probabilidades;
}

export function anotarProbabilidades(
  docentes: DocenteEmparejado[],
  probabilidades: Probabilidades | null
): DocenteEmparejado[] {
  return docentes.map((docente) => {
    if (docente.estado === "registrado") {
      return docente;
    }
    const candidatos = docente.candidatos.map((c) => {
      const valor = probabilidades?.[clavePar(docente.nombreSiu, c.codigo)];
      const probabilidad = valor != null && valor >= 0 && valor <= 1 ? valor : undefined;
      return { ...c, probabilidad };
    });
    const probabilidadNuevo =
      probabilidades && candidatos.every((c) => c.probabilidad !== undefined)
        ? 1 - Math.max(0, ...candidatos.map((c) => c.probabilidad ?? 0))
        : undefined;
    return { ...docente, candidatos, probabilidadNuevo };
  });
}

export function preseleccionar(
  codigoMateria: string,
  anotados: DocenteEmparejado[],
  selecciones: Record<string, string> = {}
): Record<string, string> {
  const preseleccionados: Record<string, string> = {};
  if (anotados.some((d) => d.estado === "nuevo" && d.probabilidadNuevo === undefined)) {
    return preseleccionados;
  }

  const ocupados = new Set([
    ...Object.values(selecciones),
    ...anotados.flatMap((d) => (d.estado === "registrado" ? [d.docente.codigo] : []))
  ]);
  const opciones = anotados
    .flatMap((d) =>
      d.estado === "nuevo"
        ? d.candidatos.map((candidato) => ({
            nombreSiu: d.nombreSiu,
            candidato,
            probabilidad: candidato.probabilidad ?? 0
          }))
        : []
    )
    .filter((o) => o.probabilidad >= 0.5)
    .sort(
      (a, b) =>
        b.probabilidad - a.probabilidad ||
        puntuarNombres(b.nombreSiu, b.candidato.nombre) -
          puntuarNombres(a.nombreSiu, a.candidato.nombre) ||
        Number(b.candidato.codigoMateria === codigoMateria) -
          Number(a.candidato.codigoMateria === codigoMateria)
    );
  for (const { nombreSiu, candidato } of opciones) {
    if (selecciones[nombreSiu] || preseleccionados[nombreSiu] || ocupados.has(candidato.codigo)) {
      continue;
    }
    preseleccionados[nombreSiu] = candidato.codigo;
    ocupados.add(candidato.codigo);
  }
  for (const docente of anotados) {
    if (
      docente.estado === "nuevo" &&
      !selecciones[docente.nombreSiu] &&
      (docente.probabilidadNuevo ?? 0) > 0.5
    ) {
      preseleccionados[docente.nombreSiu] = DOCENTE_NUEVO;
    }
  }
  return preseleccionados;
}

export function aplicarProbabilidades(
  codigoMateria: string,
  docentes: DocenteEmparejado[],
  probabilidades: Probabilidades | null,
  selecciones: Record<string, string> = {}
): { docentes: DocenteEmparejado[]; preseleccionados: Record<string, string> } {
  const anotados = anotarProbabilidades(docentes, probabilidades);
  return {
    docentes: anotados,
    preseleccionados: probabilidades ? preseleccionar(codigoMateria, anotados, selecciones) : {}
  };
}
