import type { Comision, Docente, Oferta } from "@fiuba-reviews/parser-siu";

export type Cuatrimestre = { numero: 1 | 2; anio: number };

export type OfertaMateria = {
  codigo: string;
  nombre: string;
  cuatrimestre: Cuatrimestre;
  /** Carreras cuyas ofertas del cuatrimestre incluyen la materia. */
  carreras: string[];
  comisiones: Comision[];
  /**
   * Comisiones con docentes distintos según la carrera, porque las ofertas se capturaron en otro
   * momento. Como no se sabe cuál es la más nueva, queda la versión con más docentes.
   */
  conflictos: string[];
};

export type Catedra = {
  docentes: Docente[];
  comisiones: string[];
};

export type MateriaOfertada = OfertaMateria & { catedras: Catedra[] };

/** Evento de la lectura de ofertas, que se transmite como una línea de NDJSON. */
export type EventoLectura =
  | { tipo: "progreso"; mensaje: string }
  | { tipo: "resultado"; materias: Omit<MateriaOfertada, "comisiones">[] }
  | { tipo: "error"; mensaje: string };

/** Devuelve un número negativo si `a` es anterior a `b`, positivo si es posterior o 0. */
export function compararCuatrimestres(a: Cuatrimestre, b: Cuatrimestre) {
  return a.anio - b.anio || a.numero - b.numero;
}

/** Formatea un período como `1C2026`, o `verano 2027` para los cursos de verano. */
export function formatearCuatrimestre({
  numero,
  anio
}: {
  numero: number | "verano";
  anio: number;
}) {
  return numero === "verano" ? `verano ${anio}` : `${numero}C${anio}`;
}

/**
 * Devuelve la oferta más reciente de cada materia. El SIU le muestra a cada carrera solo las
 * comisiones abiertas para sus alumnos, así que las de un mismo cuatrimestre se juntan. Los cursos
 * de verano se descartan.
 */
export function unificarOfertas(ofertas: Oferta[]): OfertaMateria[] {
  const materias = new Map<string, OfertaMateria>();

  for (const oferta of ofertas) {
    const { numero, anio } = oferta.cuatrimestre;
    if (numero === "verano") continue;
    const cuatrimestre = { numero, anio };

    for (const materia of oferta.materias) {
      const actual = materias.get(materia.codigo);
      const orden = actual ? compararCuatrimestres(cuatrimestre, actual.cuatrimestre) : 1;
      if (orden < 0) continue;

      const unificada: OfertaMateria =
        actual && orden === 0
          ? actual
          : {
              codigo: materia.codigo,
              nombre: materia.nombre,
              cuatrimestre,
              carreras: [],
              comisiones: [],
              conflictos: []
            };
      materias.set(materia.codigo, unificada);

      if (!unificada.carreras.includes(oferta.carrera)) unificada.carreras.push(oferta.carrera);

      for (const comision of materia.comisiones) {
        const i = unificada.comisiones.findIndex((c) => c.nombre === comision.nombre);
        const existente = unificada.comisiones[i];

        if (!existente) {
          unificada.comisiones.push(comision);
          continue;
        }
        if (firmarDocentes(existente.docentes) === firmarDocentes(comision.docentes)) continue;

        if (!unificada.conflictos.includes(comision.nombre)) {
          unificada.conflictos.push(comision.nombre);
        }
        if (comision.docentes.length > existente.docentes.length) {
          unificada.comisiones[i] = comision;
        }
      }
    }
  }

  return [...materias.values()].toSorted((a, b) => a.codigo.localeCompare(b.codigo));
}

/**
 * Indica si los alumnos cursan en la comisión. Las de condicionales son para rendir y las arman
 * docentes de varias cátedras, así que no forman una cátedra.
 */
export function esComisionDeCursada(comision: Comision) {
  return !/condicional/i.test(comision.nombre);
}

/**
 * Agrupa en una cátedra las comisiones de cursada que tienen los mismos docentes, como los turnos
 * de una misma cátedra en distintos días. Las comisiones sin docentes se descartan.
 */
export function agruparCatedras(comisiones: Comision[]): Catedra[] {
  const catedras = new Map<string, Catedra>();

  for (const comision of comisiones) {
    if (!esComisionDeCursada(comision) || comision.docentes.length === 0) continue;

    const docentes = comision.docentes.filter(
      (docente, i) =>
        comision.docentes.findIndex(
          (d) => normalizarNombre(d.nombre) === normalizarNombre(docente.nombre)
        ) === i
    );
    const firma = firmarDocentes(docentes);
    const catedra = catedras.get(firma);

    if (catedra) {
      catedra.comisiones.push(comision.nombre);
    } else {
      catedras.set(firma, { docentes, comisiones: [comision.nombre] });
    }
  }

  return [...catedras.values()];
}

/** Devuelve una clave del conjunto de docentes, sin repetidos y sin importar el orden. */
function firmarDocentes(docentes: Docente[]) {
  return [...new Set(docentes.map((d) => normalizarNombre(d.nombre)))].toSorted().join("\n");
}

/** Normaliza un nombre para compararlo. El SIU a veces cambia las mayúsculas o los acentos. */
function normalizarNombre(nombre: string) {
  return nombre
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleUpperCase("es");
}
