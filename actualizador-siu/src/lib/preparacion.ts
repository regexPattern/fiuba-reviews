import type { ResumenCodigos } from "./codigos";
import type { Resolucion } from "./ofertas";

export type Etapa =
  | "lectura"
  | "parseo"
  | "unificacion"
  | "provisorias"
  | "sin-registrar"
  | "codigos";
export type PasoPreparacion = {
  etapa: Etapa;
  estado: "en-curso" | "completo";
  mensaje: string;
  estrategias?: { resolucion: Resolucion; materias: number; catedras: number }[];
  desglose?: {
    titulo?: string;
    items: string[];
  }[];
  ofertas?: (
    | { carrera: string; cuatrimestre: string }
    | { carrera: string; materias: number; comisiones: number }
  )[];
};
export type InformarPaso = (paso: PasoPreparacion) => void;

export type ResumenPreparacion = {
  revision: string;
  codigos: ResumenCodigos;
};

/** Evento de la preparación, que se transmite como una línea de NDJSON. */
export type EventoPreparacion =
  | { tipo: "progreso"; pasos: PasoPreparacion[] }
  | { tipo: "resultado"; resumen: ResumenPreparacion }
  | { tipo: "error"; mensaje: string };
