import type { NombreGenerado } from "@/model/aplicacion/aplicacion";
import { normalizarNombre } from "@/model/nombres";

export type Partes = { apellidos: string; nombres: string };

export type Tramo = { texto: string; desde: number; hasta: number };

export type DecisorPartes = (
  pedidos: { nombreSiu: string; apellidos: string[]; nombres: string[] }[]
) => Promise<({ apellidos: number[]; nombres: number[] } | null)[]>;

export type Formateador = (partes: Partes[]) => Promise<(NombreGenerado | null)[]>;

export type NombrePropuesto = {
  nombre: NombreGenerado;
  confianza: number | null;
  motivos: MotivoRevision[];
};

export type MotivoRevision = "dudoso" | "por-regla" | "sin-formato";

export const MIN_CONFIANZA = 0.8;

/** Palabras que forman parte de un apellido sin ser el apellido, como en "De la Fuente". */
const CONECTORES_APELLIDOS = new Set([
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

export function opcionesApellido(nombreSiu: string): Tramo[] {
  const palabras = palabrasOriginales(nombreSiu);
  if (palabras.length < 2) {
    return [tramo(palabras, 0, palabras.length)];
  }
  return palabras.slice(1).map((_, i) => tramo(palabras, 0, i + 1));
}

export function opcionesNombre(nombreSiu: string): Tramo[] {
  const palabras = palabrasOriginales(nombreSiu);
  const opciones = new Map<string, Tramo>();
  for (let desde = 1; desde < palabras.length; desde++) {
    for (let hasta = desde + 1; hasta <= palabras.length; hasta++) {
      const opcion = tramo(palabras, desde, hasta);
      if (!opciones.has(opcion.texto)) {
        opciones.set(opcion.texto, opcion);
      }
    }
  }
  return [...opciones.values()];
}

export function partesPorDefecto(nombreSiu: string): Partes {
  const palabras = palabrasOriginales(nombreSiu);
  const normalizadas = palabras.map(normalizarNombre);
  let largo = 1;
  while (largo < palabras.length - 1 && CONECTORES_APELLIDOS.has(normalizadas[largo - 1]!)) {
    largo++;
  }
  return {
    apellidos: palabras.slice(0, largo).join(" "),
    nombres: palabras.slice(largo).join(" ")
  };
}

export function capitalizar(texto: string) {
  return texto
    .trim()
    .split(/\s+/)
    .map((palabra, i) => {
      const minuscula = palabra.toLocaleLowerCase("es");
      if (i > 0 && CONECTORES_APELLIDOS.has(normalizarNombre(palabra))) {
        return minuscula;
      }
      return minuscula.replace(
        /(^|['-])(\p{L})/gu,
        (_, previo, letra) => `${previo}${letra.toLocaleUpperCase("es")}`
      );
    })
    .join(" ");
}

export function esFormatoFiel(partes: Partes, nombre: NombreGenerado) {
  return (
    normalizarNombre(nombre.apellidos) === normalizarNombre(partes.apellidos) &&
    normalizarNombre(nombre.nombres) === normalizarNombre(partes.nombres)
  );
}

function masProbable<T>(opciones: T[], probabilidades: number[] | undefined) {
  if (!probabilidades || probabilidades.length !== opciones.length) {
    return null;
  }
  const mejor = probabilidades.indexOf(Math.max(...probabilidades));
  return { opcion: opciones[mejor]!, probabilidad: probabilidades[mejor]! };
}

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
      if (confianza === null) {
        motivos.push("por-regla");
      } else if (confianza < MIN_CONFIANZA) {
        motivos.push("dudoso");
      }
      if (!esFiel) {
        motivos.push("sin-formato");
      }
      return [nombreSiu, { nombre, confianza, motivos }];
    })
  );
}
