import type { NombreGenerado } from "./aplicacion";
import { normalizarNombre } from "./nombres";

/** Separación de un nombre del SIU (`APELLIDOS NOMBRES`) en apellidos y nombres, sin formatear. */
export type Corte = { apellidos: string; nombres: string };

/** Devuelve la probabilidad de cada corte, en el mismo orden, o `null` si no hay respuesta. */
export type DecisorCortes = (
  pedidos: { nombreSiu: string; cortes: Corte[] }[]
) => Promise<(number[] | null)[]>;

/** Devuelve cada corte con mayúsculas y acentos, en el mismo orden, o `null` si no hay respuesta. */
export type Formateador = (cortes: Corte[]) => Promise<(NombreGenerado | null)[]>;

export type NombrePropuesto = {
  nombre: NombreGenerado;
  /** Probabilidad del corte elegido, o `null` si se eligió sin la Decisions API. */
  confianza: number | null;
  /** Indica si conviene revisarlo: el corte es dudoso o el formato no salió del modelo. */
  esRevisable: boolean;
};

export const MIN_CONFIANZA_CORTE = 0.8;

const PARTICULAS = new Set([
  "DA",
  "DE",
  "DEL",
  "DELLA",
  "DI",
  "DOS",
  "DU",
  "LA",
  "LAS",
  "LOS",
  "VAN",
  "VON",
  "Y"
]);

function palabras(nombreSiu: string) {
  return normalizarNombre(nombreSiu).split(" ").filter(Boolean);
}

/** Devuelve todas las formas de separar el nombre del SIU en apellidos y nombres. */
export function cortesPosibles(nombreSiu: string): Corte[] {
  const todas = nombreSiu.trim().split(/\s+/);
  if (todas.length < 2) return [{ apellidos: todas.join(" "), nombres: "" }];
  return todas.slice(1).map((_, i) => ({
    apellidos: todas.slice(0, i + 1).join(" "),
    nombres: todas.slice(i + 1).join(" ")
  }));
}

/**
 * Devuelve el corte más probable sin consultar a nadie: el primer apellido, con las partículas que
 * lo preceden (`DI IORIO`, `DE LA FUENTE`).
 */
export function cortePorDefecto(nombreSiu: string): Corte {
  const cortes = cortesPosibles(nombreSiu);
  const lista = palabras(nombreSiu);
  let largo = 1;
  while (largo < lista.length - 1 && PARTICULAS.has(lista[largo - 1]!)) largo++;
  return cortes[Math.min(largo, cortes.length) - 1]!;
}

/** Capitaliza cada palabra y deja en minúscula las partículas que no abren el texto. */
export function capitalizar(texto: string) {
  return texto
    .trim()
    .split(/\s+/)
    .map((palabra, i) => {
      const minuscula = palabra.toLocaleLowerCase("es");
      if (i > 0 && PARTICULAS.has(normalizarNombre(palabra))) return minuscula;
      return minuscula.replace(
        /(^|['-])(\p{L})/gu,
        (_, previo, letra) => `${previo}${letra.toLocaleUpperCase("es")}`
      );
    })
    .join(" ");
}

/** Indica si el formato solo cambió mayúsculas, acentos o espacios respecto del corte. */
export function esFormatoFiel(corte: Corte, nombre: NombreGenerado) {
  return (
    normalizarNombre(nombre.apellidos) === normalizarNombre(corte.apellidos) &&
    normalizarNombre(nombre.nombres) === normalizarNombre(corte.nombres)
  );
}

/**
 * Propone apellidos y nombres para cada nombre del SIU. La Decisions API elige el corte y el
 * formateador le pone mayúsculas y acentos; si alguno no responde, o el formato cambia algo más que
 * eso, se usa una regla y el nombre queda para revisar.
 */
export async function generarNombres(
  nombresSiu: string[],
  { decidirCorte, formatear }: { decidirCorte: DecisorCortes; formatear: Formateador }
): Promise<Record<string, NombrePropuesto>> {
  const ambiguos = nombresSiu
    .map((nombreSiu) => ({ nombreSiu, cortes: cortesPosibles(nombreSiu) }))
    .filter((p) => p.cortes.length > 1);
  const probabilidades = ambiguos.length
    ? await decidirCorte(ambiguos).catch(() => ambiguos.map(() => null))
    : [];
  const decididos = new Map(
    ambiguos.map(({ nombreSiu, cortes }, i) => {
      const p = probabilidades[i];
      if (!p || p.length !== cortes.length) return [nombreSiu, null];
      const mejor = p.indexOf(Math.max(...p));
      return [nombreSiu, { corte: cortes[mejor]!, confianza: p[mejor]! }];
    })
  );

  const elegidos = nombresSiu.map((nombreSiu) => {
    const cortes = cortesPosibles(nombreSiu);
    if (cortes.length === 1) return { corte: cortes[0]!, confianza: 1 };
    return decididos.get(nombreSiu) ?? { corte: cortePorDefecto(nombreSiu), confianza: null };
  });
  const formateados = await formatear(elegidos.map((e) => e.corte)).catch(() =>
    elegidos.map(() => null)
  );

  return Object.fromEntries(
    nombresSiu.map((nombreSiu, i) => {
      const { corte, confianza } = elegidos[i]!;
      const formateado = formateados[i];
      const esFiel = !!formateado && esFormatoFiel(corte, formateado);
      const nombre = esFiel
        ? { apellidos: formateado.apellidos.trim(), nombres: formateado.nombres.trim() }
        : { apellidos: capitalizar(corte.apellidos), nombres: capitalizar(corte.nombres) };
      const esRevisable = !esFiel || confianza === null || confianza < MIN_CONFIANZA_CORTE;
      return [nombreSiu, { nombre, confianza, esRevisable }];
    })
  );
}
