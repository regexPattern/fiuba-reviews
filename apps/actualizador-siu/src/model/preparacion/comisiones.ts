import type { VersionComision } from "@/model/ofertas";
import type { Docente } from "@fiuba-reviews/parser-siu";
import { normalizarNombre } from "@/model/nombres";
import { firmaCatedra } from "@/model/ofertas";
import { sonHorariosIncompatibles } from "./horarios";

export type MotivoIdentidadDudosa = "repetida" | "horarios-incompatibles";

export function esDeCursada({ nombre }: { nombre: string }) {
  return !/condicional/i.test(nombre);
}

/** El SIU publica las comisiones para estudiantes extranjeros como «Internacionales» o «01i». */
export function esInternacional(nombre: string) {
  return /\binternacional(es)?\b/i.test(nombre) || /\b\d+i\b/.test(nombre);
}

export function claveComision(nombre: string) {
  return nombre
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleUpperCase("es")
    .replace(/^CURSO ?: ?/, "CURSO ");
}

/** El número con su sufijo y sin ceros a la izquierda: «8A» para «CURSO: 08A - PEREZ». */
export function numeroDeCurso(nombre: string) {
  return claveComision(nombre).match(/\b0*(\d+[A-Z]?)\b/)?.[1];
}

export function firmarDocentes(
  docentes: Docente[],
  representante: (nombre: string) => string = (nombre) => nombre
) {
  return firmaCatedra(docentes.map((d) => normalizarNombre(representante(d.nombre))));
}

export function motivoIdentidadDudosa(
  versiones: VersionComision[],
  representante?: (nombre: string) => string
): MotivoIdentidadDudosa | undefined {
  const hayPar = (sonDudosas: (a: VersionComision, b: VersionComision) => boolean) =>
    versiones.some((a, i) => versiones.slice(i + 1).some((b) => sonDudosas(a, b)));
  const estaRepetida = hayPar(
    (a, b) =>
      a.carrera === b.carrera &&
      (sonHorariosIncompatibles(a.clases, b.clases) ||
        firmarDocentes(a.docentes, representante) !== firmarDocentes(b.docentes, representante))
  );
  if (estaRepetida) {
    return "repetida";
  }
  return hayPar((a, b) => sonHorariosIncompatibles(a.clases, b.clases))
    ? "horarios-incompatibles"
    : undefined;
}
