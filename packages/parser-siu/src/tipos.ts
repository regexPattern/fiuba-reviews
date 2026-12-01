export type Metadata = {
  carrera: string;
  /** Los cursos de verano llevan el año en que terminan: los de 2026-2027 son de 2027. */
  cuatrimestre: { numero: 1 | 2 | "verano"; anio: number };
};

export type Docente = {
  nombre: string;
  rol: string | null;
};

export type Clase = {
  tipo: string;
  dia: string;
  inicio: string;
  fin: string;
  aula: string | null;
};

export type Subcomision = {
  nombre: string;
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
