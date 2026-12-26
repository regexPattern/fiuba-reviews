import type { MateriaDeducida } from "./preparacion";
import { compararCuatrimestres, type Cuatrimestre } from "@/model/ofertas";

export type MotivoApartada = "error-lectura" | "sin-catedras" | "oferta-anterior";

export function motivoApartada(
  { cuatrimestre, erroresLectura, catedras }: MateriaDeducida,
  ultimaActualizacion: Cuatrimestre | null
): MotivoApartada | null {
  if (ultimaActualizacion && compararCuatrimestres(cuatrimestre, ultimaActualizacion) < 0) {
    return "oferta-anterior";
  }
  if (erroresLectura.length > 0) {
    return "error-lectura";
  }
  return catedras.length === 0 ? "sin-catedras" : null;
}
