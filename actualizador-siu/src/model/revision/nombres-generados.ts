import type { NombreGenerado } from "@/model/aplicacion/aplicacion";
import { normalizarNombre } from "@/model/nombres";

/** Apellido y nombre representativos tomados de un nombre del SIU, sin formatear. */
export type Partes = { apellidos: string; nombres: string };

/** Palabras `[desde, hasta)` de un nombre del SIU. */
export type Tramo = { texto: string; desde: number; hasta: number };

/**
 * Devuelve la probabilidad de cada opción de apellido y de nombre, en el mismo orden, o `null` si
 * no hay respuesta.
 */
export type DecisorPartes = (
  pedidos: { nombreSiu: string; apellidos: string[]; nombres: string[] }[]
) => Promise<({ apellidos: number[]; nombres: number[] } | null)[]>;

/** Devuelve cada par con mayúsculas y acentos, en el mismo orden, o `null` si no hay respuesta. */
export type Formateador = (partes: Partes[]) => Promise<(NombreGenerado | null)[]>;

export type NombrePropuesto = {
  nombre: NombreGenerado;
  /** Probabilidad conjunta del apellido y el nombre, o `null` si no los eligió la Decisions API. */
  confianza: number | null;
  /** Por qué conviene revisarlo, o vacío si no hace falta. */
  motivos: MotivoRevision[];
};

/**
 * - `dudoso`: la Decisions API eligió con poca confianza.
 * - `porRegla`: la Decisions API no respondió o se contradijo, y se eligió con una regla.
 * - `sinFormato`: el formateador no respondió o cambió algo más que mayúsculas y acentos.
 */
export type MotivoRevision = "dudoso" | "porRegla" | "sinFormato";

export const MIN_CONFIANZA = 0.8;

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

function palabrasOriginales(nombreSiu: string) {
  return nombreSiu.trim().split(/\s+/).filter(Boolean);
}

function tramo(palabras: string[], desde: number, hasta: number): Tramo {
  return { texto: palabras.slice(desde, hasta).join(" "), desde, hasta };
}

/**
 * Devuelve los apellidos representativos posibles: cada comienzo del nombre del SIU que deja al
 * menos una palabra para el nombre.
 */
export function opcionesApellido(nombreSiu: string): Tramo[] {
  const palabras = palabrasOriginales(nombreSiu);
  if (palabras.length < 2) return [tramo(palabras, 0, palabras.length)];
  return palabras.slice(1).map((_, i) => tramo(palabras, 0, i + 1));
}

/**
 * Devuelve los nombres representativos posibles: cada tramo de palabras consecutivas después de la
 * primera. No tienen que seguir al apellido, porque el representativo puede saltear un segundo
 * apellido (`ALONSO RAGGIO STEFANIA` → Alonso, Stefanía). Si un texto se repite, queda el primero,
 * porque la Decisions API no acepta opciones repetidas.
 */
export function opcionesNombre(nombreSiu: string): Tramo[] {
  const palabras = palabrasOriginales(nombreSiu);
  const opciones = new Map<string, Tramo>();
  for (let desde = 1; desde < palabras.length; desde++) {
    for (let hasta = desde + 1; hasta <= palabras.length; hasta++) {
      const opcion = tramo(palabras, desde, hasta);
      if (!opciones.has(opcion.texto)) opciones.set(opcion.texto, opcion);
    }
  }
  return [...opciones.values()];
}

/**
 * Devuelve las partes más probables sin consultar a nadie: el primer apellido, con las partículas
 * que lo preceden (`DI IORIO`, `DE LA FUENTE`), y el resto como nombre.
 */
export function partesPorDefecto(nombreSiu: string): Partes {
  const palabras = palabrasOriginales(nombreSiu);
  const normalizadas = palabras.map(normalizarNombre);
  let largo = 1;
  while (largo < palabras.length - 1 && PARTICULAS.has(normalizadas[largo - 1]!)) largo++;
  return {
    apellidos: palabras.slice(0, largo).join(" "),
    nombres: palabras.slice(largo).join(" ")
  };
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

/** Indica si el formato solo cambió mayúsculas, acentos o espacios respecto de las partes. */
export function esFormatoFiel(partes: Partes, nombre: NombreGenerado) {
  return (
    normalizarNombre(nombre.apellidos) === normalizarNombre(partes.apellidos) &&
    normalizarNombre(nombre.nombres) === normalizarNombre(partes.nombres)
  );
}

function masProbable<T>(opciones: T[], probabilidades: number[] | undefined) {
  if (!probabilidades || probabilidades.length !== opciones.length) return null;
  const mejor = probabilidades.indexOf(Math.max(...probabilidades));
  return { opcion: opciones[mejor]!, probabilidad: probabilidades[mejor]! };
}

/**
 * Propone un apellido y un nombre representativos para cada nombre del SIU. La Decisions API los
 * elige y el formateador les pone mayúsculas y acentos; si alguno no responde, la elección se
 * contradice o el formato cambia algo más que eso, se usa una regla y el nombre queda para revisar.
 */
export async function generarNombres(
  nombresSiu: string[],
  { decidirPartes, formatear }: { decidirPartes: DecisorPartes; formatear: Formateador }
): Promise<Record<string, NombrePropuesto>> {
  const ambiguos = nombresSiu
    .map((nombreSiu) => ({
      nombreSiu,
      apellidos: opcionesApellido(nombreSiu),
      nombres: opcionesNombre(nombreSiu)
    }))
    .filter((p) => p.apellidos.length > 1);
  const pedidos = ambiguos.map(({ nombreSiu, apellidos, nombres }) => ({
    nombreSiu,
    apellidos: apellidos.map((t) => t.texto),
    nombres: nombres.map((t) => t.texto)
  }));
  const probabilidades = ambiguos.length
    ? await decidirPartes(pedidos).catch(() => ambiguos.map(() => null))
    : [];
  const decididos = new Map(
    ambiguos.map(({ nombreSiu, apellidos, nombres }, i) => {
      const apellido = masProbable(apellidos, probabilidades[i]?.apellidos);
      const nombre = masProbable(nombres, probabilidades[i]?.nombres);
      if (!apellido || !nombre || nombre.opcion.desde < apellido.opcion.hasta) {
        return [nombreSiu, null];
      }
      return [
        nombreSiu,
        {
          partes: { apellidos: apellido.opcion.texto, nombres: nombre.opcion.texto },
          confianza: apellido.probabilidad * nombre.probabilidad
        }
      ];
    })
  );

  const elegidos = nombresSiu.map((nombreSiu) => {
    if (opcionesApellido(nombreSiu).length <= 1) {
      return { partes: partesPorDefecto(nombreSiu), confianza: 1 };
    }
    return decididos.get(nombreSiu) ?? { partes: partesPorDefecto(nombreSiu), confianza: null };
  });
  const formateados = await formatear(elegidos.map((e) => e.partes)).catch(() =>
    elegidos.map(() => null)
  );

  return Object.fromEntries(
    nombresSiu.map((nombreSiu, i) => {
      const { partes, confianza } = elegidos[i]!;
      const formateado = formateados[i];
      const esFiel = !!formateado && esFormatoFiel(partes, formateado);
      const nombre = esFiel
        ? { apellidos: formateado.apellidos.trim(), nombres: formateado.nombres.trim() }
        : { apellidos: capitalizar(partes.apellidos), nombres: capitalizar(partes.nombres) };
      const motivos: MotivoRevision[] = [];
      if (confianza === null) motivos.push("porRegla");
      else if (confianza < MIN_CONFIANZA) motivos.push("dudoso");
      if (!esFiel) motivos.push("sinFormato");
      return [nombreSiu, { nombre, confianza, motivos }];
    })
  );
}
