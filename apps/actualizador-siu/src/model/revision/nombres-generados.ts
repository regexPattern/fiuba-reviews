import { z } from "zod";
import {
  capitalizarNombre,
  normalizarNombre,
  partesPorDefecto,
  type NombreGenerado
} from "@/model/nombres";

export const SchemaPedidoNombres = z.object({
  nombresSiu: z.array(z.string().min(1)).min(1)
});

export type Partes = { apellidos: string; nombres: string };

type Tramo = { texto: string; desde: number; hasta: number };

export type ProbabilidadesPartes = { apellidos: number[]; nombres: number[] };

export type DecisorPartes = (
  pedidos: { nombreSiu: string; apellidos: string[]; nombres: string[] }[]
) => Promise<(ProbabilidadesPartes | null)[]>;

export type Formateador = (partes: Partes[]) => Promise<(NombreGenerado | null)[]>;

export type NombrePropuesto = {
  nombre: NombreGenerado;
  confianza: number | null;
  motivos: MotivoRevision[];
};

export type MotivoRevision = "dudoso" | "por-regla" | "sin-formato";

const MIN_CONFIANZA = 0.8;

function palabrasOriginales(nombreSiu: string) {
  return nombreSiu.trim().split(/\s+/).filter(Boolean);
}

function tramo(palabras: string[], desde: number, hasta: number): Tramo {
  return { texto: palabras.slice(desde, hasta).join(" "), desde, hasta };
}

function opcionesApellido(nombreSiu: string): Tramo[] {
  const palabras = palabrasOriginales(nombreSiu);
  if (palabras.length < 2) {
    return [tramo(palabras, 0, palabras.length)];
  }
  return palabras.slice(1).map((_, i) => tramo(palabras, 0, i + 1));
}

function opcionesNombre(nombreSiu: string): Tramo[] {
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

function esFormatoFiel(partes: Partes, nombre: NombreGenerado) {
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

function elegirPartes(
  nombreSiu: string,
  probabilidades: ProbabilidadesPartes | null | undefined
): { partes: Partes; confianza: number | null } {
  const apellidos = opcionesApellido(nombreSiu);
  if (apellidos.length <= 1) {
    return { partes: partesPorDefecto(nombreSiu), confianza: 1 };
  }
  const apellido = masProbable(apellidos, probabilidades?.apellidos);
  const nombre = masProbable(opcionesNombre(nombreSiu), probabilidades?.nombres);
  if (!apellido || !nombre || nombre.opcion.desde < apellido.opcion.hasta) {
    return { partes: partesPorDefecto(nombreSiu), confianza: null };
  }
  return {
    partes: { apellidos: apellido.opcion.texto, nombres: nombre.opcion.texto },
    confianza: apellido.probabilidad * nombre.probabilidad
  };
}

function proponerNombre(
  partes: Partes,
  confianza: number | null,
  formateado: NombreGenerado | null | undefined
): NombrePropuesto {
  const esFiel = !!formateado && esFormatoFiel(partes, formateado);
  const nombre = esFiel
    ? { apellidos: formateado.apellidos.trim(), nombres: formateado.nombres.trim() }
    : {
        apellidos: capitalizarNombre(partes.apellidos),
        nombres: capitalizarNombre(partes.nombres)
      };
  const motivos: MotivoRevision[] = [];
  if (confianza === null) {
    motivos.push("por-regla");
  } else if (confianza < MIN_CONFIANZA) {
    motivos.push("dudoso");
  }
  if (!esFiel) {
    motivos.push("sin-formato");
  }
  return { nombre, confianza, motivos };
}

export async function generarNombres(
  nombresSiu: string[],
  { decidirPartes, formatear }: { decidirPartes: DecisorPartes; formatear: Formateador }
): Promise<Record<string, NombrePropuesto>> {
  const enMayusculas = nombresSiu.map((n) => n.toLocaleUpperCase("es"));
  const ambiguos = enMayusculas.filter((n) => opcionesApellido(n).length > 1);
  const probabilidades = ambiguos.length
    ? await decidirPartes(
        ambiguos.map((nombreSiu) => ({
          nombreSiu,
          apellidos: opcionesApellido(nombreSiu).map((t) => t.texto),
          nombres: opcionesNombre(nombreSiu).map((t) => t.texto)
        }))
      ).catch(() => ambiguos.map(() => null))
    : [];
  const probabilidadesPorNombre = new Map(ambiguos.map((n, i) => [n, probabilidades[i]]));

  const elegidos = enMayusculas.map((n) => elegirPartes(n, probabilidadesPorNombre.get(n)));
  const formateados = await formatear(elegidos.map((e) => e.partes)).catch(() =>
    elegidos.map(() => null)
  );

  return Object.fromEntries(
    nombresSiu.map((nombreSiu, i) => {
      const { partes, confianza } = elegidos[i]!;
      return [nombreSiu, proponerNombre(partes, confianza, formateados[i])];
    })
  );
}
