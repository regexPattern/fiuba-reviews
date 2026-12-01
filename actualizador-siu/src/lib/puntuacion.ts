import type { Candidato, DocenteEmparejado, MateriaEnRevision } from "./docentes";
import { z } from "zod";

/** Límite de preguntas por request de la Decisions API. */
export const MAX_PREGUNTAS = 400;
/** Por debajo, el candidato no se muestra. */
export const MIN_PROBABILIDAD = 0.2;
export const MIN_PROBABILIDAD_PRESELECCION = 0.9;
/** Sin la Decisions API, solo se muestran los candidatos bastante parecidos. */
export const MIN_PUNTAJE_SIN_PROBABILIDAD = 0.6;

const SchemaCandidato = z.object({
  codigo: z.string(),
  nombre: z.string(),
  nombreSiu: z.string().nullable(),
  codigoMateria: z.string()
});

export const SchemaPedidoPuntuacion = z.object({
  materia: z.object({ codigo: z.string(), nombre: z.string() }),
  /** Todos los docentes del SIU de la materia, para que se vea si dos comparten apellido. */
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

/** Probabilidad de cada par, por `clavePar`. `null` si la Decisions API no quiso responder. */
export type Probabilidades = Record<string, number | null>;

/** Devuelve la probabilidad de cada par, en el mismo orden, o `null` si no la hay. */
export type Decidir = (pedido: PedidoPuntuacion) => Promise<(number | null)[]>;

export function clavePar(nombreSiu: string, codigoDocente: string) {
  return `${nombreSiu}\n${codigoDocente}`;
}

/**
 * Devuelve el pedido para puntuar los candidatos de la materia, o `null` si no hay ninguno. Incluye
 * los vínculos de los docentes registrados, para detectar los que se hicieron mal.
 */
export function armarPedido(materia: MateriaEnRevision): PedidoPuntuacion | null {
  const pares = materia.docentes.flatMap((d) =>
    d.candidatos.map(({ codigo, nombre, nombreSiu, codigoMateria }) => ({
      nombreSiu: d.nombreSiu,
      rolesSiu: d.rolesSiu,
      candidato: { codigo, nombre, nombreSiu, codigoMateria }
    }))
  );
  if (!pares.length) return null;
  return {
    materia: { codigo: materia.codigo, nombre: materia.nombre },
    docentesSiu: [...new Set(materia.catedras.flatMap((c) => c.docentes.map((d) => d.nombre)))],
    pares
  };
}

/** Puntúa los pares en tandas que entren en un request. */
export async function puntuarPares(
  { pares, ...contexto }: PedidoPuntuacion,
  decidir: Decidir
): Promise<Probabilidades> {
  const probabilidades: Probabilidades = {};
  for (let i = 0; i < pares.length; i += MAX_PREGUNTAS) {
    const tanda = pares.slice(i, i + MAX_PREGUNTAS);
    const respuestas = await decidir({ ...contexto, pares: tanda });
    tanda.forEach((par, j) => {
      probabilidades[clavePar(par.nombreSiu, par.candidato.codigo)] = respuestas[j] ?? null;
    });
  }
  return probabilidades;
}

/**
 * Ordena y filtra los candidatos de cada docente según la Decisions API y devuelve los que se
 * pueden preseleccionar: el único candidato muy probable de un docente nuevo (contando solo los de
 * la materia, si hay alguno), si ningún otro docente lo tiene también como muy probable y no está
 * vinculado a un registrado. Sin probabilidades, quedan los candidatos más parecidos por nombre y
 * no se preselecciona nada. El docente vinculado a un registrado queda siempre primero.
 */
export function aplicarProbabilidades(
  codigoMateria: string,
  docentes: DocenteEmparejado[],
  probabilidades: Probabilidades | null
): { docentes: DocenteEmparejado[]; preseleccionados: Record<string, string> } {
  const vinculados = new Set(
    docentes.flatMap((d) => (d.estado === "registrado" ? [d.docente.codigo] : []))
  );
  const conProbabilidad = docentes.map((docente): DocenteEmparejado => {
    const esVinculado = (c: Candidato) =>
      docente.estado === "registrado" && c.codigo === docente.docente.codigo;
    const candidatos = docente.candidatos
      .map((c): Candidato => {
        const probabilidad = probabilidades?.[clavePar(docente.nombreSiu, c.codigo)];
        return probabilidad == null ? c : { ...c, probabilidad };
      })
      .filter(
        (c) =>
          esVinculado(c) ||
          (c.probabilidad === undefined
            ? c.puntaje >= MIN_PUNTAJE_SIN_PROBABILIDAD
            : c.probabilidad >= MIN_PROBABILIDAD)
      )
      .toSorted(
        (a, b) =>
          Number(esVinculado(b)) - Number(esVinculado(a)) ||
          (b.probabilidad ?? -1) - (a.probabilidad ?? -1)
      );
    return { ...docente, candidatos };
  });

  const probables = new Map<string, string[]>();
  for (const docente of conProbabilidad) {
    if (docente.estado !== "nuevo") continue;
    for (const c of docente.candidatos) {
      if ((c.probabilidad ?? 0) < MIN_PROBABILIDAD_PRESELECCION || vinculados.has(c.codigo))
        continue;
      probables.set(c.codigo, [...(probables.get(c.codigo) ?? []), docente.nombreSiu]);
    }
  }
  const preseleccionados: Record<string, string> = {};
  for (const docente of conProbabilidad) {
    if (docente.estado !== "nuevo") continue;
    const probablesDelDocente = docente.candidatos.filter(
      (c) => (c.probabilidad ?? 0) >= MIN_PROBABILIDAD_PRESELECCION && !vinculados.has(c.codigo)
    );
    // El mismo docente suele estar en la materia y en su equivalencia: se prefiere el de la materia.
    const propios = probablesDelDocente.filter((c) => c.codigoMateria === codigoMateria);
    const [unico, ...otros] = propios.length ? propios : probablesDelDocente;
    if (unico && !otros.length && probables.get(unico.codigo)?.length === 1) {
      preseleccionados[docente.nombreSiu] = unico.codigo;
    }
  }
  return { docentes: conProbabilidad, preseleccionados };
}
