import type { ComisionUnificada, VersionComision } from "@/model/ofertas";
import { normalizarNombre } from "@/model/nombres";
import { claveComision } from "./comisiones";

const LARGO_MINIMO_PALABRA_DUDOSA = 4;

/** Con `conservada` en `null`, las dos grafías son de personas distintas. */
export type DecisionGrafias = { grafias: [string, string]; conservada: string | null };

export type GrafiaPublicada = {
  nombreSiu: string;
  carreras: string[];
  roles: string[];
};

export type GrafiasDudosas = {
  grafias: [GrafiaPublicada, GrafiaPublicada];
  comisiones: string[];
  colegasEnComun: string[];
  aparecenJuntas: boolean;
  decision: DecisionGrafias | null;
};

export function claveGrafias([a, b]: readonly [string, string]) {
  return [normalizarNombre(a), normalizarNombre(b)].toSorted().join("\n");
}

/**
 * Devuelve, para cada nombre, la grafía que lo representa. Una decisión solo cuenta si las dos
 * grafías están en la oferta: si el SIU publica una sola, no hay nada que unificar.
 */
export function crearRepresentante(
  decisiones: DecisionGrafias[],
  nombresPublicados: string[]
): (nombre: string) => string {
  const publicados = new Map(nombresPublicados.map((n) => [normalizarNombre(n), n]));
  const reemplazos = new Map<string, string>();
  const claveFinal = (nombre: string) => {
    let clave = normalizarNombre(nombre);
    for (let siguiente = reemplazos.get(clave); siguiente; siguiente = reemplazos.get(clave)) {
      clave = siguiente;
    }
    return clave;
  };
  for (const { grafias, conservada } of decisiones) {
    if (
      conservada === null ||
      ![...grafias, conservada].every((g) => publicados.has(normalizarNombre(g)))
    ) {
      continue;
    }
    const destino = claveFinal(conservada);
    for (const origen of grafias.map(claveFinal)) {
      if (origen !== destino) {
        reemplazos.set(origen, destino);
      }
    }
  }
  return (nombre) =>
    reemplazos.has(normalizarNombre(nombre)) ? publicados.get(claveFinal(nombre))! : nombre;
}

export function buscarGrafiasDudosas(
  comisiones: ComisionUnificada[],
  decisiones: DecisionGrafias[]
): GrafiasDudosas[] {
  const decisionesPorClave = new Map(decisiones.map((d) => [claveGrafias(d.grafias), d]));
  const dudosas = new Map<string, GrafiasDudosas>();
  const versionesPorComision = Map.groupBy(
    comisiones.flatMap((c) => c.versiones),
    (v) => claveComision(v.nombre)
  );

  for (const versiones of versionesPorComision.values()) {
    const { nombre } = versiones[0]!;
    const publicadas = new Map<string, string>();
    for (const docente of versiones.flatMap((v) => v.docentes)) {
      const clave = normalizarNombre(docente.nombre);
      if (!publicadas.has(clave)) {
        publicadas.set(clave, docente.nombre);
      }
    }
    const claves = [...publicadas.keys()].toSorted();
    for (const [i, a] of claves.entries()) {
      for (const b of claves.slice(i + 1)) {
        if (!sonGrafiasParecidas(a, b)) {
          continue;
        }
        const clave = claveGrafias([a, b]);
        const previa = dudosas.get(clave);
        if (previa) {
          previa.comisiones.push(nombre);
          continue;
        }
        dudosas.set(clave, {
          grafias: [
            describirGrafia(publicadas.get(a)!, comisiones),
            describirGrafia(publicadas.get(b)!, comisiones)
          ],
          comisiones: [nombre],
          colegasEnComun: colegasEnComun(a, b, comisiones),
          aparecenJuntas: comisiones.some((c) => c.versiones.some((v) => publicaA(v, a, b))),
          decision: decisionesPorClave.get(clave) ?? null
        });
      }
    }
  }
  return [...dudosas.values()];
}

/** Iguales salvo por una letra de más, de menos, cambiada o permutada en una sola palabra. */
export function sonGrafiasParecidas(a: string, b: string) {
  const palabrasA = normalizarNombre(a).split(" ");
  const palabrasB = normalizarNombre(b).split(" ");
  if (palabrasA.length !== palabrasB.length) {
    return false;
  }
  const distintas = palabrasA.flatMap((palabra, i) =>
    palabra === palabrasB[i] ? [] : [[palabra, palabrasB[i]!] as const]
  );
  const [unica] = distintas;
  return (
    distintas.length === 1 &&
    unica!.every((p) => p.length >= LARGO_MINIMO_PALABRA_DUDOSA) &&
    difierenEnUnaLetra(...unica!)
  );
}

function difierenEnUnaLetra(a: string, b: string) {
  let inicio = 0;
  while (inicio < Math.min(a.length, b.length) && a[inicio] === b[inicio]) {
    inicio++;
  }
  const restoA = a.slice(inicio);
  const restoB = b.slice(inicio);
  return (
    restoA.slice(1) === restoB.slice(1) ||
    restoA.slice(1) === restoB ||
    restoA === restoB.slice(1) ||
    (restoA[0] === restoB[1] && restoA[1] === restoB[0] && restoA.slice(2) === restoB.slice(2))
  );
}

function publicaA(version: VersionComision, ...claves: string[]) {
  const nombres = new Set(version.docentes.map((d) => normalizarNombre(d.nombre)));
  return claves.every((clave) => nombres.has(clave));
}

function describirGrafia(nombreSiu: string, comisiones: ComisionUnificada[]): GrafiaPublicada {
  const clave = normalizarNombre(nombreSiu);
  const versiones = comisiones.flatMap((c) => c.versiones).filter((v) => publicaA(v, clave));
  const roles = versiones
    .flatMap((v) => v.docentes)
    .flatMap((d) => (d.rol && normalizarNombre(d.nombre) === clave ? [d.rol] : []));
  return {
    nombreSiu,
    carreras: [...new Set(versiones.map((v) => v.carrera))],
    roles: [...new Set(roles)]
  };
}

function colegasEnComun(a: string, b: string, comisiones: ComisionUnificada[]) {
  const versiones = comisiones.flatMap((c) => c.versiones);
  const colegasDe = (clave: string) =>
    new Map(
      versiones
        .filter((v) => publicaA(v, clave))
        .flatMap((v) => v.docentes)
        .map((d) => [normalizarNombre(d.nombre), d.nombre])
    );
  const deB = colegasDe(b);
  return [...colegasDe(a)].flatMap(([clave, nombre]) =>
    clave !== a && clave !== b && deB.has(clave) ? [nombre] : []
  );
}
