import type { Comision, Docente } from "@fiuba-reviews/parser-siu";

export type Cuatrimestre = { numero: 1 | 2; anio: number };

/** Comisión tal como la ve una carrera. Otra carrera puede ver la misma con otros docentes. */
export type ComisionOfertada = Comision & { carrera: string };

export type OfertaMateria = {
  codigo: string;
  nombre: string;
  cuatrimestre: Cuatrimestre;
  /** Carreras cuyas ofertas del cuatrimestre incluyen la materia. */
  carreras: string[];
  comisiones: ComisionOfertada[];
};

/**
 * Grupo de docentes que dan la materia juntos. Se identifica por sus docentes y no por el nombre
 * de la comisión, que puede cambiar según la carrera.
 */
export type Catedra = {
  docentes: Docente[];
  comisiones: string[];
  /** Carreras en las que se ofrece la cátedra. */
  carreras: string[];
};

/**
 * Cómo se armó la oferta de una materia a partir de las de cada carrera:
 * - `oferta-mas-reciente`: una sola carrera la ofrece en el cuatrimestre más reciente.
 * - `coincidentes`: varias carreras la ofrecen con las mismas cátedras.
 * - `union`: cada carrera ve cátedras distintas y se juntan.
 * - `discrepancias`: alguna comisión tiene docentes distintos según la carrera.
 */
export type Resolucion = "oferta-mas-reciente" | "coincidentes" | "union" | "discrepancias";

export type MateriaOfertada = OfertaMateria & { catedras: Catedra[]; resolucion: Resolucion };

/** Materia como se le manda al cliente, sin las comisiones crudas. */
export type MateriaListada = Omit<MateriaOfertada, "comisiones">;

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
