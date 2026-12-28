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
 * El SIU publica "Sin docentes" cuando no hay nadie asignado. El valor `ausente` indica que
 * falta el campo o que el parser no pudo leerlo. Es normal que falte si hay subcomisiones.
 */
export type CampoDocentes = "publicado" | "sin-docentes" | "ausente";

export type Subcomision = {
  nombre: string;
  campoDocentes: CampoDocentes;
  docentes: Docente[];
  clases: Clase[];
};

/**
 * Cuando el SIU divide una comisión, publica los docentes y las clases en cada subcomisión.
 * La teórica común suele llevar el nombre de la comisión. Cada práctica tiene su propia
 * subcomisión.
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
