import type { AvisoRevision } from "@/model/preparacion/avisos";
import type { GrafiasDudosas } from "@/model/preparacion/grafias";
import type {
  CampoDocentes,
  Clase,
  Comision,
  Docente,
  Subcomision
} from "@fiuba-reviews/parser-siu";

export type Cuatrimestre = { numero: 1 | 2; anio: number };

/** Lo que publica una oferta de una carrera sobre una materia, sin interpretar. */
export type AporteCarrera = {
  carrera: string;
  comisiones: Comision[];
};

export type OfertaMateria = {
  codigo: string;
  nombre: string;
  cuatrimestre: Cuatrimestre;
  carreras: string[];
  codigosCarreras: number[];
  /**
   * Una carrera tiene más de un aporte solo si dos de sus envíos traen el mismo cuatrimestre con
   * diferencias en la materia. En ese caso hay que elegir cuál usar.
   */
  aportes: AporteCarrera[];
};

/** Cómo publicó una carrera una comisión, ya sin condicionales, coordinadores ni «A DESIGNAR». */
export type VersionComision = {
  carrera: string;
  nombre: string;
  campoDocentes: CampoDocentes;
  docentes: Docente[];
  clases: Clase[];
  subcomisiones: Subcomision[];
  porDesignar: string[];
};

export type ComisionUnificada = {
  nombre: string;
  docentes: Docente[];
  versiones: VersionComision[];
  tieneDiferencias: boolean;
  tieneVersionCompleta: boolean;
};

export type Catedra = {
  docentes: Docente[];
  comisiones: string[];
  carreras: string[];
};

export type Resolucion = "unica" | "iguales" | "union" | "conflicto";

export type ErrorLectura = { carrera: string; comision: string; subcomision?: string };

/** Todo lo que se deduce de los aportes de una materia una vez tomadas las decisiones. */
export type Deduccion = {
  catedras: Catedra[];
  comisiones: ComisionUnificada[];
  resolucion: Resolucion;
  grafiasDudosas: GrafiasDudosas[];
  carrerasSinElegir: string[];
  erroresLectura: ErrorLectura[];
  avisos: AvisoRevision[];
};

export function firmaCatedra(docentes: Iterable<string>) {
  return [...new Set(docentes)].toSorted().join("\n");
}

export function compararCuatrimestres(a: Cuatrimestre, b: Cuatrimestre) {
  return a.anio - b.anio || a.numero - b.numero;
}

export function formatearCuatrimestre({
  numero,
  anio
}: {
  numero: number | "verano";
  anio: number;
}) {
  return numero === "verano" ? `verano ${anio}` : `${numero}C${anio}`;
}
