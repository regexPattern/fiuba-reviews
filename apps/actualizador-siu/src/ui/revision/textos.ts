import type { MotivoApartada } from "@/model/preparacion/apartadas";

const FORMATO_LISTA = new Intl.ListFormat("es", { type: "conjunction" });

export const MOTIVOS_APARTADA = {
  "sin-catedras": "Sin comisiones con docentes",
  "error-lectura": "Con comisiones que no se pudieron leer",
  "oferta-anterior": "Con una oferta posterior ya aplicada"
} satisfies Record<MotivoApartada, string>;

export function describirComision(nombre: string) {
  const curso = nombre.match(/^curso\s*:?\s*(\d+[a-z]?)\b/i);
  return curso ? `Curso ${curso[1]!.toUpperCase()}` : nombre.trim();
}

export function enumerar(textos: string[]) {
  return FORMATO_LISTA.format(textos);
}

export function enumerarComisiones(nombres: string[]) {
  return enumerar([...new Set(nombres.map(describirComision))]);
}

export function abreviarCarrera(carrera: string) {
  return carrera.replace(/^ingenier[ií]a (en )?/i, "");
}

export function enumerarCarreras(carreras: string[]) {
  return enumerar(carreras.map(abreviarCarrera));
}
