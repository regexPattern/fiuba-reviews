import type { MateriaListada } from "./ofertas";
import type { Docente } from "@fiuba-reviews/parser-siu";
import { normalizarNombre } from "./nombres";

/** Roles de `prioridad_rol`, de mayor a menor prioridad. */
export const ROLES = [
  "profesor consulto",
  "profesor titular",
  "profesor asociado",
  "profesor adjunto",
  "jefe de trabajos prácticos",
  "ayudante",
  "responsable asignatura"
] as const;

export type Rol = (typeof ROLES)[number];

/** El SIU no es consistente con los roles: mezcla abreviaturas, géneros y variantes. */
const REGLAS_ROL: [RegExp, Rol][] = [
  [/^profesor\/?a? consulto/, "profesor consulto"],
  [/^(profesor\/?a? )?titular/, "profesor titular"],
  [/^profesor\/?a? asociado/, "profesor asociado"],
  [/^profesor\/?a? adjunto/, "profesor adjunto"],
  [/^(jefe\/?a? (de )?trabajos practicos|jtp)$/, "jefe de trabajos prácticos"],
  [/^ayudante\b/, "ayudante"],
  [/^responsable (de )?asignatura$/, "responsable asignatura"]
];

/** Devuelve el rol de `prioridad_rol` que corresponde a uno del SIU, o `null` si no se conoce. */
export function mapearRol(rolSiu: string | null): Rol | null {
  if (!rolSiu) return null;
  const rol = normalizarNombre(rolSiu).toLocaleLowerCase("es");
  return REGLAS_ROL.find(([regla]) => regla.test(rol))?.[1] ?? null;
}

/** Docente de la base, de la materia o de una de sus equivalencias del plan anterior. */
export type DocenteRegistrado = {
  codigo: string;
  nombre: string;
  nombreSiu: string | null;
  codigoMateria: string;
};

export type Candidato = DocenteRegistrado & {
  /** Parecido de los nombres por trigramas, entre 0 y 1. */
  puntaje: number;
  /** Probabilidad de que sea el mismo docente según la Decisions API, si respondió. */
  probabilidad?: number;
  /** Comentarios suyos que nombran una palabra del SIU que su nombre no tiene, recortados. */
  menciones?: string[];
  /**
   * Docentes del SIU que están en la misma cátedra que el docente a identificar y que ya habían
   * compartido cátedra con el candidato en la base.
   */
  colegas?: string[];
};

export type DocenteEmparejado = {
  nombreSiu: string;
  /** El de mayor prioridad entre las comisiones de la materia. */
  rol: Rol | null;
  rolesSiu: string[];
} & (
  | { estado: "registrado"; docente: DocenteRegistrado }
  | {
      estado: "nuevo";
      candidatos: Candidato[];
      /** Probabilidad de que no sea ninguno de los candidatos, si la Decisions API respondió. */
      probabilidadNuevo?: number;
    }
);

export type MateriaEnRevision = MateriaListada & { docentes: DocenteEmparejado[] };

/** Bajo, porque la Decisions API ordena después los candidatos por probabilidad. */
export const MIN_PUNTAJE_CANDIDATO = 0.3;
export const MAX_CANDIDATOS = 5;

/** Devuelve los trigramas de un texto como los arma `pg_trgm`: por palabra y con relleno. */
function trigramas(texto: string) {
  const resultado = new Set<string>();
  const palabras = normalizarNombre(texto)
    .toLocaleLowerCase("es")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  for (const palabra of palabras) {
    const rellena = `  ${palabra} `;
    for (let i = 0; i + 3 <= rellena.length; i++) resultado.add(rellena.slice(i, i + 3));
  }
  return resultado;
}

function similitud(a: Set<string>, b: Set<string>) {
  if (a.size === 0 || b.size === 0) return 0;
  let comunes = 0;
  for (const t of a) if (b.has(t)) comunes++;
  return comunes / (a.size + b.size - comunes);
}

/**
 * Devuelve qué tan parecido es un nombre del SIU a uno de la base, entre 0 y 1. Muchos docentes
 * cargados antes del SIU solo tienen el apellido, así que se toma la mejor coincidencia entre el
 * nombre completo y cada tramo de palabras consecutivas del SIU (como `word_similarity`).
 */
export function puntuarNombres(nombreSiu: string, nombre: string) {
  const objetivo = trigramas(nombre);
  const palabras = normalizarNombre(nombreSiu).split(" ");
  const largo = normalizarNombre(nombre).split(" ").length;
  let puntaje = similitud(trigramas(nombreSiu), objetivo);
  for (let i = 0; i < palabras.length; i++) {
    for (let j = i + 1; j <= Math.min(palabras.length, i + largo); j++) {
      puntaje = Math.max(puntaje, similitud(trigramas(palabras.slice(i, j).join(" ")), objetivo));
    }
  }
  return puntaje;
}

/**
 * Indica si el `nombre_siu` guardado es el comienzo del actual. El SIU viejo recortaba los nombres
 * (`palacios patricia elizabe`) o mostraba solo el primer nombre (`wilk bernardo`).
 */
function esComienzo(guardado: string, actual: string) {
  return guardado.includes(" ") && actual.startsWith(guardado);
}

/**
 * Empareja los docentes del SIU de una materia con los de la base. Se toma como el mismo docente
 * el de la materia con el mismo `nombre_siu`, o con uno que es el comienzo del actual si no hay
 * otro que también lo sea. Para el resto se proponen candidatos parecidos de la materia y de sus
 * equivalencias, que confirma una persona.
 */
export function emparejarDocentes(
  codigoMateria: string,
  docentesSiu: Docente[],
  registrados: DocenteRegistrado[]
): DocenteEmparejado[] {
  const porNombre = new Map<string, { nombreSiu: string; rolesSiu: string[] }>();
  for (const { nombre, rol } of docentesSiu) {
    const clave = normalizarNombre(nombre);
    const docente = porNombre.get(clave) ?? { nombreSiu: nombre, rolesSiu: [] };
    if (rol && !docente.rolesSiu.includes(rol)) docente.rolesSiu.push(rol);
    porNombre.set(clave, docente);
  }

  const propios = registrados.flatMap((docente) =>
    docente.codigoMateria === codigoMateria && docente.nombreSiu
      ? [{ docente, clave: normalizarNombre(docente.nombreSiu) }]
      : []
  );
  const emparejados = new Map<string, DocenteRegistrado>();
  for (const { docente, clave } of propios) {
    if (porNombre.has(clave)) emparejados.set(clave, docente);
  }
  const usados = new Set([...emparejados.values()].map((d) => d.codigo));
  const sinEmparejar = [...porNombre.keys()].filter((clave) => !emparejados.has(clave));
  for (const { docente, clave } of propios) {
    if (usados.has(docente.codigo)) continue;
    const [actual, ...otros] = sinEmparejar.filter((c) => esComienzo(clave, c));
    if (!actual || otros.length) continue;
    const rivales = propios.filter(
      (p) => p.docente !== docente && !usados.has(p.docente.codigo) && esComienzo(p.clave, actual)
    );
    if (rivales.length) continue;
    emparejados.set(actual, docente);
    usados.add(docente.codigo);
  }
  const libres = registrados.filter((d) => !usados.has(d.codigo));

  return [...porNombre].map(([clave, { nombreSiu, rolesSiu }]) => {
    const rol = ROLES.find((r) => rolesSiu.some((s) => mapearRol(s) === r)) ?? null;
    const docente = emparejados.get(clave);
    if (docente) return { nombreSiu, rol, rolesSiu, estado: "registrado", docente };
    const candidatos = libres
      .map((d) => ({
        ...d,
        puntaje: Math.max(
          puntuarNombres(nombreSiu, d.nombre),
          d.nombreSiu ? puntuarNombres(nombreSiu, d.nombreSiu) : 0
        ),
        esPropio: d.codigoMateria === codigoMateria,
        parecido: similitud(trigramas(nombreSiu), trigramas(d.nombreSiu ?? d.nombre))
      }))
      .filter((c) => c.puntaje >= MIN_PUNTAJE_CANDIDATO)
      // Muchos empatan con solo el apellido; se prefieren los de la materia y los más completos.
      .toSorted(
        (a, b) =>
          b.puntaje - a.puntaje ||
          Number(b.esPropio) - Number(a.esPropio) ||
          b.parecido - a.parecido
      )
      .slice(0, MAX_CANDIDATOS)
      .map(({ codigo, nombre, nombreSiu, codigoMateria, puntaje }) => ({
        codigo,
        nombre,
        nombreSiu,
        codigoMateria,
        puntaje
      }));
    return { nombreSiu, rol, rolesSiu, estado: "nuevo", candidatos };
  });
}

/**
 * Devuelve los docentes del SIU que comparten cátedra con `nombreSiu` en la oferta y que ya la
 * compartían con el candidato en la base. La misma persona tiene un docente distinto en cada
 * materia, así que no alcanza con el código: también se reconoce por el `nombre_siu` o por el
 * nombre del docente con el que está emparejado.
 */
export function buscarColegas(
  nombreSiu: string,
  catedras: { docentes: { nombre: string }[] }[],
  docentes: DocenteEmparejado[],
  colegasBase: Omit<DocenteRegistrado, "codigoMateria">[]
): string[] {
  const propio = normalizarNombre(nombreSiu);
  const conocidos = new Set(
    colegasBase.flatMap((c) => [
      c.codigo,
      `nombre:${normalizarNombre(c.nombre)}`,
      ...(c.nombreSiu ? [`siu:${normalizarNombre(c.nombreSiu)}`] : [])
    ])
  );
  const companeros = new Set(
    catedras
      .map((c) => c.docentes.map((d) => normalizarNombre(d.nombre)))
      .filter((nombres) => nombres.includes(propio))
      .flat()
  );
  companeros.delete(propio);
  return docentes.flatMap((d) => {
    const clave = normalizarNombre(d.nombreSiu);
    if (!companeros.has(clave)) return [];
    const esColega =
      conocidos.has(`siu:${clave}`) ||
      (d.estado === "registrado" &&
        (conocidos.has(d.docente.codigo) ||
          conocidos.has(`nombre:${normalizarNombre(d.docente.nombre)}`)));
    return esColega ? [d.nombreSiu] : [];
  });
}
