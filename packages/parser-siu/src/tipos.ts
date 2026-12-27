export type Metadata = {
  carrera: string;
  cuatrimestre: { numero: 1 | 2 | "verano"; anio: number };
};

export type Docente = {
  nombre: string;
  rol: string | null;
};

export const DIAS_SIU = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo"
] as const;

export type DiaSiu = (typeof DIAS_SIU)[number];

export type Clase = {
  tipo: string;
  dia: DiaSiu;
  inicio: string;
  fin: string;
  aula: string | null;
};

/**
 * `sin-docentes` es lo que publica el SIU cuando no hay nadie asignado. `ausente` indica que el
 * campo no apareció o no se pudo leer, salvo en una comisión con subcomisiones, donde es normal.
 */
export type CampoDocentes = "publicado" | "sin-docentes" | "ausente";

export type Subcomision = {
  nombre: string;
  campoDocentes: CampoDocentes;
  docentes: Docente[];
  clases: Clase[];
};

/**
 * Algunas comisiones se dividen en subcomisiones, cada una con sus docentes y sus clases: en
 * general una con el mismo nombre que la comisión (la teórica común) y otras por cada práctica.
 * En esos casos los docentes y las clases están en las subcomisiones y no en la comisión.
 */
export type Comision = Subcomision & {
  subcomisiones: Subcomision[];
};

export type Materia = {
  codigo: string;
  nombre: string;
  comisiones: Comision[];
};

export type Oferta = Metadata & {
  materias: Materia[];
};
