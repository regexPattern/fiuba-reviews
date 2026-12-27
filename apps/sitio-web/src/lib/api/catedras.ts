import type { Cuatrimestre } from "../cuatrimestres";
import type { Catedra, CatedrasMateria, Clase, ErrorApi } from "./schemas";
import { diaSemana, type clase } from "@fiuba-reviews/db/schema";

type FilaClase = Pick<
  typeof clase.$inferSelect,
  "codigoComision" | "dia" | "inicio" | "fin" | "asincronica" | "sede"
>;

export type FilaCatedra = {
  catedra: { codigo: string; nombre: string };
  clase: FilaClase | null;
};

export const MATERIA_INEXISTENTE: ErrorApi = {
  error: "No existe ninguna materia con ese código."
};

export function armarCatedrasMateria(
  materia: { codigo: string; nombre: string },
  ultimaActualizacion: Cuatrimestre | null,
  filas: FilaCatedra[]
): CatedrasMateria {
  return {
    materia: { codigo: materia.codigo, nombre: materia.nombre },
    ultimaActualizacion,
    catedras: armarCatedras(filas)
  };
}

function armarCatedras(filas: FilaCatedra[]): Catedra[] {
  const porCatedra = Map.groupBy(filas, (fila) => fila.catedra.codigo);

  return [...porCatedra.values()]
    .map((filasCatedra) => {
      const comisiones = armarComisiones(filasCatedra.flatMap((fila) => fila.clase ?? []));
      return {
        nombre: filasCatedra[0].catedra.nombre,
        ...(comisiones && { comisiones })
      };
    })
    .toSorted((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

function armarComisiones(clases: FilaClase[]): Catedra["comisiones"] {
  if (clases.length === 0) {
    return undefined;
  }
  const porComision = Map.groupBy(clases, (clase) => clase.codigoComision);

  return [...porComision]
    .toSorted(([a], [b]) => a - b)
    .map(([, clasesComision]) => ({
      clases: clasesComision.toSorted(compararClases).map(armarClase)
    }));
}

function compararClases(a: FilaClase, b: FilaClase) {
  return (
    diaSemana.enumValues.indexOf(a.dia) - diaSemana.enumValues.indexOf(b.dia) ||
    a.inicio.localeCompare(b.inicio)
  );
}

function armarClase({ dia, inicio, fin, asincronica, sede }: FilaClase): Clase {
  return {
    dia,
    inicio: formatearHora(inicio),
    fin: formatearHora(fin),
    asincronica,
    ...(sede && { sede })
  };
}

function formatearHora(hora: string) {
  return hora.slice(0, "HH:MM".length);
}
