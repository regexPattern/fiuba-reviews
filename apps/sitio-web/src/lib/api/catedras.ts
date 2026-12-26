import type { Cuatrimestre } from "../cuatrimestres";
import type { Catedra, CatedrasMateria, Clase, ErrorApi } from "./schemas";
import type { clase } from "@fiuba-reviews/db/schema";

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

/** Las filas tienen que venir en el orden en que se muestran las comisiones y las clases. */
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
    .map((filasCatedra) => ({
      nombre: filasCatedra[0].catedra.nombre,
      comisiones: armarComisiones(filasCatedra.flatMap((fila) => fila.clase ?? []))
    }))
    .toSorted((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

function armarComisiones(clases: FilaClase[]): Catedra["comisiones"] {
  if (clases.length === 0) {
    return undefined;
  }
  const porComision = Map.groupBy(clases, (clase) => clase.codigoComision);

  return [...porComision.values()].map((clasesComision) => ({
    clases: clasesComision.map(armarClase)
  }));
}

function armarClase({ dia, inicio, fin, asincronica, sede }: FilaClase): Clase {
  return {
    dia,
    inicio: formatearHora(inicio),
    fin: formatearHora(fin),
    asincronica,
    sede: sede ?? undefined
  };
}

function formatearHora(hora: string) {
  return hora.slice(0, "HH:MM".length);
}
