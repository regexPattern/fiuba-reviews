import type { MateriaConCodigo, ResumenCodigos } from "@/model/codigos";
import type { DocenteEmparejado } from "@/model/docentes";
import type { MateriaListada, Resolucion } from "@/model/ofertas";

type OfertaLeida = { carrera: string; cuatrimestre: string };

/** Totales con los que se termina trabajando después de leer las ofertas. */
export type ResumenPreparacion = {
  /** Ofertas que aportan alguna materia, con cuántas. */
  ofertas: (OfertaLeida & { materias: number })[];
  /** Ofertas que no aportan ninguna materia porque otras más nuevas las cubren. */
  tapadas: OfertaLeida[];
  sinPeriodos: OfertaLeida[];
  estrategias: { resolucion: Resolucion; materias: number; catedras: number }[];
  catedras: number;
  docentes: number;
  sinCatedras: MateriaConCodigo[];
};

/**
 * Materia de la oferta con sus docentes emparejados, por código con el que se la busca en la base:
 * el propio y, si está sin registrar, el de cada no identificada con la que se la puede vincular.
 */
export type MateriaPreparada = MateriaListada & {
  docentes: Record<string, DocenteEmparejado[]>;
};

export type Preparacion = {
  resumen: ResumenPreparacion;
  codigos: ResumenCodigos;
  materias: MateriaPreparada[];
};
