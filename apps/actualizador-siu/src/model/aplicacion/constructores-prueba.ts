import type { MateriaAplicada } from "./ofertas-procesadas";
import type { Cuatrimestre } from "@/model/ofertas";

/** El código de cada docente es su nombre SIU y el de cada cátedra, la materia y su posición. */
export function aplicada(
  codigoMateria: string,
  ultimaActualizacion: Cuatrimestre,
  ...catedras: string[][]
): [string, MateriaAplicada] {
  const nombres = [...new Set(catedras.flat())];
  return [
    codigoMateria,
    {
      ultimaActualizacion,
      vinculados: nombres.map((nombreSiu) => ({
        codigo: nombreSiu,
        nombre: nombreSiu,
        nombreSiu,
        nombreCompleto: { apellidos: nombreSiu, nombres: nombreSiu },
        codigoMateria
      })),
      catedras: catedras.map((docentes, i) => ({
        codigo: `${codigoMateria}-${i}`,
        activa: true,
        docentes: docentes.map((d) => ({ codigo: d, rol: "ayudante" }))
      }))
    }
  ];
}
