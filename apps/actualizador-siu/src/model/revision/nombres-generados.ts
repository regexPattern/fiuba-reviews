import { z } from "zod";
import {
  CONECTORES_APELLIDOS,
  capitalizarNombre,
  normalizarNombre,
  partesPorDefecto,
  type NombreGenerado
} from "@/model/nombres";

export const SchemaPedidoNombres = z.object({
  nombresSiu: z.array(z.string().min(1)).min(1),
  codigosPorNombreSiu: z.record(z.string(), z.guid()).optional()
});

export type PedidoNombres = z.infer<typeof SchemaPedidoNombres>;

type ContextoNombre = { menciones?: string[] };

export type Partes = { apellidos: string; nombres: string };

type Tramo = { texto: string; desde: number; hasta: number };

type Eleccion = { apellido: Tramo; nombre: Tramo; confianza: number | null };

export type ProbabilidadesPartes = { apellidos: number[]; nombres: number[] };

export type DecisorPartes = (
  pedidos: (ContextoNombre & { nombreSiu: string; apellidos: string[]; nombres: string[] })[]
) => Promise<(ProbabilidadesPartes | null)[]>;

export type Formateador = (
  partes: (Partes & ContextoNombre)[]
) => Promise<(NombreGenerado | null)[]>;

export type NombrePropuesto = {
  nombre: NombreGenerado;
  confianza: number | null;
  motivos: MotivoRevision[];
  alternativa?: NombreGenerado;
};

export type MotivoRevision = "contradice-regla" | "dudoso" | "por-regla" | "sin-formato";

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

function elegirPorDefecto(nombreSiu: string, confianza: number | null): Eleccion {
  const palabras = palabrasOriginales(nombreSiu);
  const corte = palabrasOriginales(partesPorDefecto(nombreSiu).apellidos).length;
  return {
    apellido: tramo(palabras, 0, corte),
    nombre: tramo(palabras, corte, palabras.length),
    confianza
  };
}

function elegirPartes(
  nombreSiu: string,
  probabilidades: ProbabilidadesPartes | null | undefined
): Eleccion {
  const apellidos = opcionesApellido(nombreSiu);
  if (apellidos.length <= 1) {
    return elegirPorDefecto(nombreSiu, 1);
  }
  const apellido = masProbable(apellidos, probabilidades?.apellidos);
  const nombre = masProbable(opcionesNombre(nombreSiu), probabilidades?.nombres);
  if (!apellido || !nombre || nombre.opcion.desde < apellido.opcion.hasta) {
    return elegirPorDefecto(nombreSiu, null);
  }
  return {
    apellido: apellido.opcion,
    nombre: nombre.opcion,
    confianza: apellido.probabilidad * nombre.probabilidad
  };
}

function agruparConConectores(palabras: string[]): Tramo[] {
  const grupos: Tramo[] = [];
  let desde = 0;
  palabras.forEach((palabra, i) => {
    const esUltima = i === palabras.length - 1;
    if (esUltima || !CONECTORES_APELLIDOS.has(normalizarNombre(palabra))) {
      grupos.push(tramo(palabras, desde, i + 1));
      desde = i + 1;
    }
  });
  return grupos;
}

// Con dos o cuatro grupos, lo habitual es que la mitad sean apellidos y la otra mitad nombres.
// Con otras cantidades no se sabe dónde terminan los apellidos, así que no se contradice a la IA.
function buscarAlternativa(nombreSiu: string, { apellido, nombre }: Eleccion): Partes | null {
  const grupos = agruparConConectores(palabrasOriginales(nombreSiu));
  if (grupos.length !== 2 && grupos.length !== 4) {
    return null;
  }
  const primerApellido = grupos[0]!;
  const primerNombre = grupos[grupos.length / 2]!;
  const respetaElReparto =
    apellido.hasta >= primerApellido.hasta &&
    apellido.hasta <= primerNombre.desde &&
    nombre.desde >= primerNombre.desde;
  const esLaMisma = apellido.texto === primerApellido.texto && nombre.texto === primerNombre.texto;
  return respetaElReparto || esLaMisma
    ? null
    : { apellidos: primerApellido.texto, nombres: primerNombre.texto };
}

function aplicarFormato(partes: Partes, formateado: NombreGenerado | null | undefined) {
  if (formateado && esFormatoFiel(partes, formateado)) {
    return {
      nombre: { apellidos: formateado.apellidos.trim(), nombres: formateado.nombres.trim() },
      esFiel: true
    };
  }
  return {
    nombre: {
      apellidos: capitalizarNombre(partes.apellidos),
      nombres: capitalizarNombre(partes.nombres)
    },
    esFiel: false
  };
}

function proponerNombre(
  partes: Partes,
  confianza: number | null,
  formateado: NombreGenerado | null | undefined,
  alternativa: NombreGenerado | undefined
): NombrePropuesto {
  const { nombre, esFiel } = aplicarFormato(partes, formateado);
  const motivos: MotivoRevision[] = [];
  if (alternativa) {
    motivos.push("contradice-regla");
  }
  if (confianza === null) {
    motivos.push("por-regla");
  } else if (confianza < MIN_CONFIANZA) {
    motivos.push("dudoso");
  }
  if (!esFiel) {
    motivos.push("sin-formato");
  }
  return { nombre, confianza, motivos, ...(alternativa && { alternativa }) };
}

export async function generarNombres(
  nombresSiu: string[],
  { decidirPartes, formatear }: { decidirPartes: DecisorPartes; formatear: Formateador },
  mencionesPorNombre: ReadonlyMap<string, string[]> = new Map()
): Promise<Record<string, NombrePropuesto>> {
  const pedidos = nombresSiu.map((n) => {
    const menciones = mencionesPorNombre.get(n);
    return {
      nombreSiu: n.toLocaleUpperCase("es"),
      contexto: menciones?.length ? { menciones } : {}
    };
  });
  const ambiguos = pedidos.filter(({ nombreSiu }) => opcionesApellido(nombreSiu).length > 1);
  const probabilidades = ambiguos.length
    ? await decidirPartes(
        ambiguos.map(({ nombreSiu, contexto }) => ({
          nombreSiu,
          ...contexto,
          apellidos: opcionesApellido(nombreSiu).map((t) => t.texto),
          nombres: opcionesNombre(nombreSiu).map((t) => t.texto)
        }))
      ).catch(() => ambiguos.map(() => null))
    : [];
  const probabilidadesPorPedido = new Map(ambiguos.map((pedido, i) => [pedido, probabilidades[i]]));

  const elegidos = pedidos.map((pedido) => {
    const { nombreSiu, contexto } = pedido;
    const eleccion = elegirPartes(nombreSiu, probabilidadesPorPedido.get(pedido));
    return {
      contexto,
      confianza: eleccion.confianza,
      partes: { apellidos: eleccion.apellido.texto, nombres: eleccion.nombre.texto },
      alternativa: buscarAlternativa(nombreSiu, eleccion)
    };
  });
  const conAlternativa = elegidos.filter((e) => e.alternativa !== null);
  const formateados = await formatear([
    ...elegidos.map((e) => ({ ...e.partes, ...e.contexto })),
    ...conAlternativa.map((e) => ({ ...e.alternativa!, ...e.contexto }))
  ]).catch(() => []);
  const alternativas = new Map(
    conAlternativa.map((e, i) => [
      e,
      aplicarFormato(e.alternativa!, formateados[elegidos.length + i]).nombre
    ])
  );

  return Object.fromEntries(
    elegidos.map((e, i) => [
      nombresSiu[i]!,
      proponerNombre(e.partes, e.confianza, formateados[i], alternativas.get(e))
    ])
  );
}
