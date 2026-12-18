export type Cuatrimestre = { numero: number; anio: number };

export function esPosterior(a: Cuatrimestre, b: Cuatrimestre) {
  return a.anio > b.anio || (a.anio === b.anio && a.numero > b.numero);
}

export function esMismoCuatrimestre(a: Cuatrimestre, b: Cuatrimestre) {
  return a.numero === b.numero && a.anio === b.anio;
}

export function formatearCuatrimestre({ numero, anio }: Cuatrimestre) {
  return `${numero}C${anio}`;
}
