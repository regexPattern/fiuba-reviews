import { z } from "zod";
import {
  puntuarNombres,
  type Candidato,
  type DocenteEmparejado,
  type MateriaEnRevision
} from "./docentes";

/** Valor elegido para un docente del SIU que no está en la base. */
export const DOCENTE_NUEVO = "nuevo";

/** Límite de preguntas por request de la Decisions API. */
export const MAX_PREGUNTAS = 400;
export const MIN_PROBABILIDAD_PRESELECCION = 0.9;
/** Por debajo, el candidato se oculta salvo que la cátedra o la Decisions API lo respalden. */
export const MIN_PUNTAJE_SIN_PROBABILIDAD = 0.6;
/** Desde acá la Decisions API muestra un candidato que por el nombre quedaba oculto. */
export const MIN_PROBABILIDAD_VISIBLE = 0.2;
/** Por debajo, la Decisions API veta a un candidato respaldado por la cátedra. */
export const MIN_PROBABILIDAD_RESPALDADO = 0.5;

/**
 * Indica si la cátedra respalda al candidato: sigue en ella con alguien con quien ya estaba en la
 * base y el nombre se parece bastante. Las cátedras suelen mantener el plantel, así que al resolver
 * alcanza para preseleccionarlo aunque la Decisions API no esté segura.
 */
export function esRespaldado(candidato: Candidato) {
  return !!candidato.colegas?.length && candidato.puntaje >= MIN_PUNTAJE_SIN_PROBABILIDAD;
}

function esMuyProbable(candidato: Candidato) {
  const { probabilidad } = candidato;
  if (probabilidad === undefined) return esRespaldado(candidato);
  return (
    probabilidad >= MIN_PROBABILIDAD_PRESELECCION ||
    (esRespaldado(candidato) && probabilidad >= MIN_PROBABILIDAD_RESPALDADO)
  );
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
export type Asistente = (pedido: PedidoPuntuacion) => Promise<(number | null)[]>;

export function clavePar(nombreSiu: string, codigoDocente: string) {
  return `${nombreSiu}\n${codigoDocente}`;
}

/** Devuelve el pedido para puntuar los candidatos de la materia, o `null` si no hay ninguno. */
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

/**
 * Ordena los candidatos de cada docente nuevo según la Decisions API y el respaldo de la
 * cátedra, y devuelve los que se pueden preseleccionar: el único candidato muy probable o
 * respaldado de un docente (contando solo los de la materia, si hay alguno), si ningún otro
 * docente lo tiene también, o `DOCENTE_NUEVO` si no tiene candidatos o es muy probable que no sea
 * ninguno. Sin probabilidades no se preselecciona nada.
 */
export function aplicarProbabilidades(
  codigoMateria: string,
  docentes: DocenteEmparejado[],
  probabilidades: Probabilidades | null
): { docentes: DocenteEmparejado[]; preseleccionados: Record<string, string> } {
  const conProbabilidad = docentes.map((docente): DocenteEmparejado => {
    if (docente.estado !== "nuevo") return docente;
    const puntuados = docente.candidatos.map((c): Candidato => {
      const probabilidad = probabilidades?.[clavePar(docente.nombreSiu, c.codigo)];
      return probabilidad == null ? c : { ...c, probabilidad };
    });
    // Solo se estima si la API respondió por todos los candidatos: uno sin respuesta podría ser el
    // mismo docente.
    const probabilidadNuevo =
      probabilidades && puntuados.length && puntuados.every((c) => c.probabilidad !== undefined)
        ? 1 - Math.max(...puntuados.map((c) => c.probabilidad ?? 0))
        : undefined;
    // La API puede sumar candidatos pero no ocultar los que ya se veían: se equivoca con los
    // docentes cargados solo con el apellido.
    const candidatos = puntuados
      .filter(
        (c) =>
          c.puntaje >= MIN_PUNTAJE_SIN_PROBABILIDAD ||
          !!c.colegas?.length ||
          (c.probabilidad ?? 0) >= MIN_PROBABILIDAD_VISIBLE
      )
      .toSorted(
        (a, b) =>
          (b.probabilidad ?? -1) - (a.probabilidad ?? -1) ||
          Number(esRespaldado(b)) - Number(esRespaldado(a))
      );
    return { ...docente, candidatos, probabilidadNuevo };
  });

  const probables = new Map<string, string[]>();
  for (const docente of conProbabilidad) {
    if (docente.estado !== "nuevo") continue;
    for (const c of docente.candidatos) {
      if (!esMuyProbable(c)) continue;
      probables.set(c.codigo, [...(probables.get(c.codigo) ?? []), docente.nombreSiu]);
    }
  }
  const preseleccionados: Record<string, string> = {};
  if (!probabilidades) return { docentes: conProbabilidad, preseleccionados };
  for (const [i, docente] of conProbabilidad.entries()) {
    if (docente.estado !== "nuevo") continue;
    const original = docentes[i];
    const sinCandidatos = original?.estado === "nuevo" && !original.candidatos.length;
    // Si la cátedra respalda a alguno pero la API lo descarta, se deja para decidir a mano.
    if (
      !docente.candidatos.some(esRespaldado) &&
      (sinCandidatos || (docente.probabilidadNuevo ?? 0) >= MIN_PROBABILIDAD_PRESELECCION)
    ) {
      preseleccionados[docente.nombreSiu] = DOCENTE_NUEVO;
      continue;
    }
    const probablesDelDocente = docente.candidatos.filter(esMuyProbable);
    // Un `nombre_siu` viejo puede venir de una vinculación equivocada o de un error del SIU (`er
    // maria gabriela` por `GRÖER MARIA GABRIELA`): se prefiere el nombre de la base más parecido.
    const parecidos = Map.groupBy(probablesDelDocente, (c) =>
      puntuarNombres(docente.nombreSiu, c.nombre)
    );
    const masParecidos = parecidos.get(Math.max(...parecidos.keys())) ?? [];
    // El mismo docente suele estar en la materia y en su equivalencia: se prefiere el de la
    // materia.
    const propios = masParecidos.filter((c) => c.codigoMateria === codigoMateria);
    const [unico, ...otros] = propios.length ? propios : masParecidos;
    if (unico && !otros.length && probables.get(unico.codigo)?.length === 1) {
      preseleccionados[docente.nombreSiu] = unico.codigo;
    }
  }
  return { docentes: conProbabilidad, preseleccionados };
}
