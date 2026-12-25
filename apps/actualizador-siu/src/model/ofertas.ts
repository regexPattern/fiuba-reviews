import type { Comision, Docente } from "@fiuba-reviews/parser-siu";

export type Cuatrimestre = { numero: 1 | 2; anio: number };

export type ComisionOfertada = Comision & { carrera: string };

export type OfertaMateria = {
  codigo: string;
  nombre: string;
  cuatrimestre: Cuatrimestre;
  carreras: string[];
  comisiones: ComisionOfertada[];
};

export type Catedra = {
  docentes: Docente[];
  comisiones: string[];
  carreras: string[];
};

export type Resolucion = "unica" | "iguales" | "union" | "conflicto";

export type MateriaOfertada = OfertaMateria & { catedras: Catedra[]; resolucion: Resolucion };

export type MateriaListada = Omit<MateriaOfertada, "comisiones">;

export function firmaCatedra(docentes: Iterable<string>) {
  return [...new Set(docentes)].toSorted().join("\n");
}

export function compararCuatrimestres(a: Cuatrimestre, b: Cuatrimestre) {
  return a.anio - b.anio || a.numero - b.numero;
}

export function formatearCuatrimestre({
  numero,
  anio
}: {
  numero: number | "verano";
  anio: number;
}) {
  return numero === "verano" ? `verano ${anio}` : `${numero}C${anio}`;
}
