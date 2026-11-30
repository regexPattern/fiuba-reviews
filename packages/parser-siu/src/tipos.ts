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

export type Comision = {
  nombre: string;
  docentes: Docente[];
  clases: Clase[];
};

export type Materia = {
  codigo: string;
  nombre: string;
  comisiones: Comision[];
};

export type Oferta = Metadata & {
  materias: Materia[];
};
