import type { AporteCarrera } from "@/model/ofertas";
import type { OfertaRecibida } from "@/model/preparacion/preparacion";
import type {
  CampoDocentes,
  Clase,
  Comision,
  Docente,
  Materia,
  Subcomision
} from "@fiuba-reviews/parser-siu";

type ConDocentes = (string | Docente)[];

export function docente(nombre: string, rol: string | null = null): Docente {
  return { nombre, rol };
}

export function clase(dia: Clase["dia"], inicio = "19:00", fin = "22:00"): Clase {
  return { tipo: "Teórica", dia, inicio, fin, aula: null };
}

function campoDe(docentes: ConDocentes): CampoDocentes {
  return docentes.length > 0 ? "publicado" : "sin-docentes";
}

export function subcomision(
  nombre: string,
  docentes: ConDocentes,
  clases: Clase[] = [],
  campoDocentes = campoDe(docentes)
): Subcomision {
  return {
    nombre,
    campoDocentes,
    docentes: docentes.map((d) => (typeof d === "string" ? docente(d) : d)),
    clases
  };
}

export function comision(
  nombre: string,
  docentes: ConDocentes,
  clases: Clase[] = [],
  subcomisiones: Subcomision[] = []
): Comision {
  return { ...subcomision(nombre, docentes, clases), subcomisiones };
}

export function comisionDividida(nombre: string, subcomisiones: Subcomision[]): Comision {
  return { ...subcomision(nombre, [], [], "ausente"), subcomisiones };
}

export function aporte(carrera: string, comisiones: Comision[]): AporteCarrera {
  return { carrera, comisiones };
}

export function materia(codigo: string, comisiones: Comision[]): Materia {
  return { codigo, nombre: `MATERIA ${codigo}`, comisiones };
}

const codigosCarreras = new Map<string, number>();

export function codigoDeCarrera(carrera: string) {
  const codigo = codigosCarreras.get(carrera) ?? codigosCarreras.size + 1;
  codigosCarreras.set(carrera, codigo);
  return codigo;
}

export function oferta(
  carrera: string,
  cuatrimestre: OfertaRecibida["cuatrimestre"],
  materias: Materia[]
): OfertaRecibida {
  return { carrera, codigoCarrera: codigoDeCarrera(carrera), cuatrimestre, materias };
}
